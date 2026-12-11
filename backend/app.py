"""
BCR Servicios Unificados — orquestador principal.

Cada módulo de negocio vive en su propia carpeta (lluvias/, social/, agenda/,
semana_datos/) y expone un APIRouter. Este archivo solo:
  - Crea la app FastAPI y middlewares.
  - Inicializa la DB.
  - Monta los routers de cada módulo.
  - Sirve los frontends estáticos (con cache-busting).
"""
import os
import re

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from auth import (
    require_auth, role_for_password, token_for_role,
    authenticate_user, create_session, get_actor, hash_password,
    verify_password_hash, seed_users_if_empty, Actor,
)
from config import STATIC_DIR, NoCacheStaticFiles, get_module_html, APP_VERSION
from database import Base, engine, get_db, SessionLocal
from migrate import migrate

# Importamos los módulos de modelos para que SQLAlchemy registre las tablas
# antes de create_all (side effect del import).
import agenda_models  # noqa: F401
import user_models  # noqa: F401  — registra AppUser + UserSession (login por usuario)
import bot.db_models  # noqa: F401  — registra BotExchange + BotSession
import capacita.models  # noqa: F401  — registra CapacitaLead
import metricas.models  # noqa: F401  — registra Programa + Instancia
import noticias.models  # noqa: F401  — registra tabla noticias (sitio Más BCR)
import abuela.models  # noqa: F401  — registra tablas ab_* (panel interno de la murga: caja, ensayos, toques)
import claves.models  # noqa: F401  — registra claves_programas + claves_renders (recortes del programa)
import fundacion.models  # noqa: F401  — registra fundacion_actividades (agenda de la Fundación)
import disponibilidad.models  # noqa: F401  — registra disp_ensayo_responses (relevamiento de disponibilidad)

# Routers de cada módulo
from agenda.router import router as agenda_api
from bot.router import router as bot_api
from buscador.router import router as buscador_api
from compromisos.router import router as compromisos_api
from capacita.router import router as capacita_api
from lluvias.router import router as lluvias_api
from social.router import router as social_api
from semana_datos.router import router as semana_datos_api
from metricas.router import router as metricas_api
from noticias.router import (
    router as noticias_api, site as noticias_site,
    kit_api as noticias_kit_api, videos_api as noticias_videos_api,
)
from abuela.router import router as abuela_api
from admin.router import router as admin_api  # panel de usuarios (sólo admin)
from claves.router import router as claves_api  # recortes del programa (Fase C)
from fundacion.router import router as fundacion_api  # agenda de la Fundación BCR
from disponibilidad.router import router as disponibilidad_api  # relevamiento de disponibilidad


# Crear tablas y ejecutar migraciones (incluido seed de efemérides si la tabla
# está vacía).
Base.metadata.create_all(bind=engine)
migrate()

# Seed de usuarios individuales (login por email). Sólo actúa la 1ra vez y si
# está seteada USERS_BOOTSTRAP_PASSWORD; si no, no hace nada (el login compartido
# sigue funcionando). No rompe nada existente.
_seed_db = SessionLocal()
try:
    seed_users_if_empty(_seed_db)
finally:
    _seed_db.close()


app = FastAPI(title="BCR Servicios Unificados")


@app.get("/health")
async def health_check():
    return {"status": "ok", "version": "1.3.0"}


# ---------------------------------------------------------
# Autenticación (público — POST /api/auth/login; GET /api/auth/check requiere token)
# ---------------------------------------------------------
@app.post("/api/auth/login")
async def auth_login(payload: dict, db: Session = Depends(get_db)):
    # Si viene "email" → login por usuario individual (contraseña propia en DB).
    # Si no → login compartido/área (contraseña por rol, como siempre). Así conviven
    # los dos durante la transición: nadie pierde acceso.
    email = (payload.get("email") or "").strip()
    password = payload.get("password") or ""
    if email:
        user = authenticate_user(db, email, password)
        if not user:
            raise HTTPException(status_code=401, detail="Email o contraseña incorrectos")
        token = create_session(db, user)
        return {
            "token": token,
            "role": user.role,
            "email": user.email,
            "name": user.name,
            "is_admin": user.is_admin,
            "must_change_password": user.must_change_password,
        }
    role = role_for_password(password)
    if role:
        # Token propio del rol: el backend lo usa para saber quién sos y aplicar
        # permisos; el frontend usa `role` para ajustar la UI.
        return {"token": token_for_role(role), "role": role}
    raise HTTPException(status_code=401, detail="Contraseña incorrecta")


@app.post("/api/auth/change-password")
async def auth_change_password(payload: dict, actor: Actor = Depends(get_actor),
                               db: Session = Depends(get_db)):
    """Cambio de contraseña del usuario logueado (login por email). En el primer
    ingreso (must_change_password) no pide la actual; después sí."""
    if actor.user is None:
        raise HTTPException(status_code=400, detail="El cambio de contraseña es sólo para usuarios individuales.")
    new_password = payload.get("new_password") or ""
    if len(new_password) < 8:
        raise HTTPException(status_code=400, detail="La nueva contraseña debe tener al menos 8 caracteres.")
    user = db.query(user_models.AppUser).filter(user_models.AppUser.id == actor.user.id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if not user.must_change_password:
        # Cambio voluntario (no forzado): exige la contraseña actual.
        if not verify_password_hash(payload.get("current_password") or "", user.password_hash):
            raise HTTPException(status_code=400, detail="La contraseña actual es incorrecta.")
    user.password_hash = hash_password(new_password)
    user.must_change_password = False
    db.commit()
    return {"ok": True}


@app.get("/api/auth/check")
async def auth_check(_: bool = Depends(require_auth)):
    return {"ok": True}


@app.get("/api/auth/me")
async def auth_me(actor: Actor = Depends(get_actor)):
    """Info del actor logueado (para que el front ajuste la UI: rol, si es usuario,
    admin, si debe cambiar contraseña)."""
    return {
        "role": actor.role,
        "email": actor.email,
        "name": actor.user.name if actor.user else None,
        "is_user": actor.user is not None,
        "is_admin": actor.is_admin,
        "must_change_password": bool(actor.user and actor.user.must_change_password),
    }


# CORS restringido a los dominios propios (antes era "*"). Los frontends de la
# app son same-origin (se sirven del mismo host que la API), así que esto no los
# afecta; sólo evita que sitios de terceros llamen a la API desde el navegador.
ALLOWED_ORIGINS = [
    "https://bcrapps.com",
    "https://www.bcrapps.com",
    "https://bcr-lluvias-app.onrender.com",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Cabeceras de seguridad en todas las respuestas.
# - Anti-clickjacking: ninguna página de la app debe embeberse en sitios de
#   terceros (MásBCR y los paneles incluidos). X-Frame-Options (navegadores
#   viejos) + CSP frame-ancestors 'self' (moderno). 'self' permite que las
#   páginas de la app se embeban entre sí (mismo origen) pero no desde afuera.
#   frame-ancestors NO afecta a que NOSOTROS embebamos a otros (ej. Power BI en
#   el tablero) ni a los scripts/estilos inline.
# - No ponemos una CSP completa (script-src/style-src) porque la app usa mucho
#   inline y la rompería; frame-ancestors es seguro de agregar solo.
@app.middleware("http")
async def _security_headers(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    # Excepción: las infografías (/infografias/*) son públicas y están pensadas
    # para embeberse en sitios de terceros (ej. la web de un colega/medio), así
    # que ahí permitimos framing desde cualquier origen. El resto de la app sigue
    # bloqueada contra clickjacking (sólo mismo origen).
    if request.url.path.startswith("/infografias/"):
        response.headers["Content-Security-Policy"] = "frame-ancestors *"
        if "x-frame-options" in response.headers:
            del response.headers["x-frame-options"]
    else:
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Content-Security-Policy", "frame-ancestors 'self'")
    return response


# ---------------------------------------------------------
# Routers de los módulos
# ---------------------------------------------------------
app.include_router(lluvias_api)
app.include_router(social_api)
app.include_router(agenda_api)
app.include_router(semana_datos_api)
app.include_router(bot_api)
app.include_router(buscador_api)
app.include_router(capacita_api)
app.include_router(metricas_api)
app.include_router(compromisos_api)
app.include_router(noticias_api)      # API del admin (/api/noticias)
app.include_router(noticias_kit_api)     # API del Kit Multimedia (/api/kit)
app.include_router(noticias_videos_api)  # API de Videos (/api/videos)
app.include_router(noticias_site)        # sitio público server-rendered (/noticias/...)
app.include_router(abuela_api)
app.include_router(admin_api)            # panel de usuarios (/api/admin/*, sólo admin)
app.include_router(claves_api)           # recortes del programa Claves (/api/claves/*)
app.include_router(fundacion_api)        # agenda de la Fundación BCR (/api/fundacion/*)
app.include_router(disponibilidad_api)   # relevamiento de disponibilidad (/api/disponibilidad/*)


# ---------------------------------------------------------
# Scheduler in-process del bot (cron jobs de scrapers BCR).
# Asume un único worker — ver bot/scheduler.py si escalamos.
# ---------------------------------------------------------
from bot.scheduler import start as start_bot_scheduler  # noqa: E402

start_bot_scheduler()


# ---------------------------------------------------------
# Archivos estáticos generados por la app (uploads, mapas, videos).
# Cachean libremente — los nombres incluyen UUIDs/timestamps, son inmutables.
# ---------------------------------------------------------
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


# ---------------------------------------------------------
# Endpoints custom para los frontends — sirven el HTML con __VERSION__
# reemplazado por el commit hash (cache-busting). Cada módulo necesita un
# redirect de /modulo a /modulo/ para que las URLs relativas del HTML se
# resuelvan contra el directorio.
# ---------------------------------------------------------
def _make_html_handlers(module: str):
    """Genera el par (redirect, index) para un módulo dado."""
    async def redirect():
        return RedirectResponse(url=f"/{module}/", status_code=307)

    async def index():
        return HTMLResponse(
            content=get_module_html(module),
            headers={"Cache-Control": "no-cache, must-revalidate"},
        )
    return redirect, index


for _mod in ("lluvias", "social", "agenda", "semana-datos", "abuela", "claves", "canciones", "layout", "disponibilidad", "trigo", "instructivotye"):
    _redir, _idx = _make_html_handlers(_mod)
    app.get(f"/{_mod}")(_redir)
    app.get(f"/{_mod}/")(_idx)


# Disponibilidad — vista de resultados en URL aparte (/disponibilidad/admin).
# Sirve el MISMO SPA que la vista pública; el JS detecta la ruta y muestra sólo
# los resultados (detrás de contraseña). El público no tiene ningún enlace a esta
# vista. Se registra antes del mount estático para tener precedencia.
@app.get("/disponibilidad/admin")
async def _disponibilidad_admin():
    return HTMLResponse(
        content=get_module_html("disponibilidad"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# Bot — página de revisión/aprobación de la coyuntura automática. Protegida por
# auth.js (a diferencia del chat /bot que es público). Se registra antes del
# mount estático de /bot para precedencia. Sirve coyuntura.html (no index.html).
@app.get("/bot/coyuntura")
async def _bot_coyuntura():
    with open(os.path.join(STATIC_DIR, "bot", "coyuntura.html"), encoding="utf-8") as f:
        html = f.read().replace("__VERSION__", APP_VERSION)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-cache, must-revalidate"})


# Noticias (Más BCR) — editor de carga (admin), protegido por auth.js. El sitio
# público (/noticias/, /noticias/nota/{slug}, ...) lo sirve el router server-rendered.
@app.get("/noticias/admin")
async def _noticias_admin():
    with open(os.path.join(STATIC_DIR, "noticias", "admin.html"), encoding="utf-8") as f:
        html = f.read().replace("__VERSION__", APP_VERSION)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-cache, must-revalidate"})


# Kit Multimedia — admin de galerías. En /noticias/kit-admin (NO /noticias/kit/admin
# para no chocar con la ruta pública /noticias/kit/{cat}).
@app.get("/noticias/kit-admin")
async def _noticias_kit_admin():
    with open(os.path.join(STATIC_DIR, "noticias", "kit-admin.html"), encoding="utf-8") as f:
        html = f.read().replace("__VERSION__", APP_VERSION)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-cache, must-revalidate"})


@app.get("/noticias/videos-admin")
async def _noticias_videos_admin():
    with open(os.path.join(STATIC_DIR, "noticias", "videos-admin.html"), encoding="utf-8") as f:
        html = f.read().replace("__VERSION__", APP_VERSION)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-cache, must-revalidate"})


# Panel de administración de usuarios (login por email). Protegido por auth.js +
# require_admin en el backend: aunque alguien abra la página, /api/admin/* le
# devuelve 403 si no es admin. La página misma verifica /api/auth/me y muestra
# "sin permisos" si no corresponde.
def _admin_users_page():
    with open(os.path.join(STATIC_DIR, "admin", "index.html"), encoding="utf-8") as f:
        html = f.read().replace("__VERSION__", APP_VERSION)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-cache, must-revalidate"})


@app.get("/admin")
async def _admin_index():
    return _admin_users_page()


@app.get("/admin/")
async def _admin_index_slash():
    return _admin_users_page()


# ---------------------------------------------------------
# Agenda de Compromisos institucionales (vista pública para autoridades BCR).
# URL: /compromisos/{token}  — el token se valida en el frontend contra el API.
# Servimos el mismo HTML para cualquier token: el JS lee el token del path y
# pega al /api/compromisos/{token} que sí valida y devuelve 404 si no coincide.
# ---------------------------------------------------------
@app.get("/compromisos")
async def _compromisos_page_public():
    return HTMLResponse(
        content=get_module_html("compromisos"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


@app.get("/compromisos/{token}")
async def _compromisos_page(token: str):  # noqa: ARG001 — compat links viejos con token
    return HTMLResponse(
        content=get_module_html("compromisos"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# Agenda de la Fundación BCR — vista con link privado por token.
# URL: /fundacion/{token}. Servimos el mismo HTML para cualquier token: el JS lo
# lee del path y pega a /api/fundacion/actividades?token=… que valida (401 si no).
@app.get("/fundacion/{token}")
async def _fundacion_page(token: str):  # noqa: ARG001 — el token lo valida el API
    return HTMLResponse(
        content=get_module_html("fundacion"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# Puerta de edición: /fundacion/{token}/admin sirve la MISMA página, pero el JS
# detecta el sufijo "admin" y abre el login. El botón Editar sólo aparece con una
# sesión válida (rol Comunicación); el link sin /admin nunca lo muestra.
@app.get("/fundacion/{token}/admin")
async def _fundacion_admin_page(token: str):  # noqa: ARG001
    return HTMLResponse(
        content=get_module_html("fundacion"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# BCR Capacita — formulario público de campaña (/capacita/). CSS/JS en archivos
# separados dentro de la carpeta, así que servimos el index.html con FileResponse.
_CAPACITA_DIR = os.path.join(STATIC_DIR, "capacita")


@app.get("/capacita")
async def _capacita_redirect():
    return RedirectResponse(url="/capacita/", status_code=307)


@app.get("/capacita/")
async def _capacita_index():
    return FileResponse(
        os.path.join(_CAPACITA_DIR, "index.html"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


@app.get("/capacita/admin")
async def _capacita_admin():
    return FileResponse(
        os.path.join(_CAPACITA_DIR, "admin.html"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# Infografías estáticas (públicas, sin login). Cada una es un HTML autocontenido
# en static/infografias/<slug>/index.html. Para publicar una nueva: crear la
# carpeta con su index.html — no hace falta tocar código.
_INFOGRAFIAS_DIR = os.path.join(STATIC_DIR, "infografias")
# Slug seguro: sólo minúsculas, dígitos y guiones (evita path traversal).
_INFOGRAFIA_SLUG_RE = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")


def _infografia_response(slug: str):
    if not _INFOGRAFIA_SLUG_RE.match(slug):
        raise HTTPException(status_code=404, detail="Infografía no encontrada")
    path = os.path.join(_INFOGRAFIAS_DIR, slug, "index.html")
    if not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="Infografía no encontrada")
    return FileResponse(path, headers={"Cache-Control": "no-cache, must-revalidate"})


@app.get("/infografias/{slug}")
async def _infografia_redirect(slug: str):
    return RedirectResponse(url=f"/infografias/{slug}/", status_code=307)


@app.get("/infografias/{slug}/")
async def _infografia_index(slug: str):
    return _infografia_response(slug)


# Compatibilidad: la URL vieja /informeejemplo redirige a la nueva ubicación.
@app.get("/informeejemplo")
@app.get("/informeejemplo/")
async def _informeejemplo_moved():
    return RedirectResponse(url="/infografias/inversion-siembra/", status_code=301)


# Métricas FBCR — dashboard público (/metricas/) + admin de carga
# (/metricas/admin). CSS/JS inline en cada HTML, así que FileResponse directo.
_METRICAS_DIR = os.path.join(STATIC_DIR, "metricas")


@app.get("/metricas")
async def _metricas_redirect():
    return RedirectResponse(url="/metricas/", status_code=307)


@app.get("/metricas/")
async def _metricas_index():
    return FileResponse(
        os.path.join(_METRICAS_DIR, "index.html"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


@app.get("/metricas/admin")
async def _metricas_admin():
    return FileResponse(
        os.path.join(_METRICAS_DIR, "admin.html"),
        headers={"Cache-Control": "no-cache, must-revalidate"},
    )


# ---------------------------------------------------------
# Frontends estáticos. NoCacheStaticFiles fuerza al browser a revalidar.
# html=False en todos porque los endpoints de arriba sirven el index.html
# con __VERSION__ inyectada.
# ---------------------------------------------------------
app.mount("/lluvias", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "lluvias"), html=False), name="lluvias_ui")
app.mount("/social", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "social"), html=False), name="social_ui")
app.mount("/agenda", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "agenda"), html=False), name="agenda_ui")
app.mount("/semana-datos", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "semana-datos"), html=False), name="semana_datos_ui")
app.mount("/bot", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "bot"), html=False), name="bot_ui")
app.mount("/capacita", NoCacheStaticFiles(directory=_CAPACITA_DIR, html=False), name="capacita_ui")
app.mount("/metricas", NoCacheStaticFiles(directory=_METRICAS_DIR, html=False), name="metricas_ui")
app.mount("/abuela", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "abuela"), html=False), name="abuela_ui")
# Armador de "El Más Acá" (murga): calculadora de duración de la versión 45/50'.
# Puro front estático (sin API ni DB); los bloques viven embebidos en el JS.
app.mount("/canciones", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "canciones"), html=False), name="canciones_ui")
# Armador de placas de cobertura (editor de imágenes client-side para redes).
app.mount("/layout", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "layout"), html=False), name="layout_ui")
app.mount("/disponibilidad", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "disponibilidad"), html=False), name="disponibilidad_ui")
# Generador de placas del Relevamiento de Trigo (A4 PDF + 4 placas de X), client-side.
app.mount("/trigo", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "trigo"), html=False), name="trigo_ui")
# Instructivos T&E Express: micrositio estático con guías/microvideos de rendiciones
# de gastos. Datos en js/data/tareas.js; videos externos (Cloudinary/Drive), PDFs locales.
app.mount("/instructivotye", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "instructivotye"), html=False), name="instructivotye_ui")

# Prototipo de la nueva web institucional (HTML estáticos autocontenidos). El hub
# lo abre en /portal/bcr_home_mvp_34.html; las páginas se enlazan entre sí por
# nombre relativo. NoCache para poder iterar el prototipo sin caché del browser.
app.mount("/portal", NoCacheStaticFiles(directory=os.path.join(STATIC_DIR, "portal"), html=False), name="portal")


@app.get("/")
async def root():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
