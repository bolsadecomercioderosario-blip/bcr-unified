from sqlalchemy import Column, String, Boolean, Integer, JSON
from pydantic import BaseModel
from typing import List, Optional
from database import Base

# SQLAlchemy Model (DB Table)
class Activity(Base):
    __tablename__ = "activities"

    id = Column(String, primary_key=True, index=True)
    date = Column(String, nullable=False)
    time = Column(String, nullable=False)
    # Multi-día: si end_date está seteado y es posterior a date, la actividad se
    # extiende de date a end_date y se muestra en cada día del rango. Vacío = un
    # solo día (comportamiento por defecto de todo lo ya cargado).
    end_date = Column(String, default="")
    # Rango horario opcional: si end_time está, se muestra "HH:MM a HH:MM".
    end_time = Column(String, default="")
    title = Column(String, nullable=False)
    description = Column(String, default="")
    location = Column(String, default="")
    observations = Column(String, default="")
    responsible = Column(String, default="")
    external_name = Column(String, default="")
    channels = Column(JSON, default=list) # Stores the list of channels
    done = Column(Boolean, default=False)
    drive_bcr = Column(String, default="")
    drive_santiago = Column(String, default="")
    copy_instagram = Column(String, default="")
    copy_linkedin = Column(String, default="")
    participants = Column(String, default="")
    story_type = Column(String, default="Video")
    conectados_title = Column(String, default="")
    conectados_text = Column(String, default="")
    is_custom = Column(Boolean, default=False)
    order_index = Column(Integer, default=0)
    image_url = Column(String, default="")
    # "fixed" | "variable" | None — None significa que es una actividad normal,
    # no un bloque de newsletter. Reemplaza el viejo flag observations='FIXED_BLOCK'
    # que era frágil (cualquier edit del form lo pisaba).
    block_type = Column(String, nullable=True, default=None)
    # Origen / dueño de la actividad. Define en qué superficie aparece:
    #   "secretaria"   → la carga Secretaría; es parte de la Agenda de
    #                    Compromisos (se ve en la landing pública y la edita
    #                    Secretaría). Comunicación la ve, pero los Datos
    #                    Generales son solo-lectura para ella.
    #   "comunicacion" → la crea Comunicación; vive sólo en la app de
    #                    Comunicación, nunca en la landing ni para Secretaría.
    # Reemplaza al viejo canal "Agenda Compromisos".
    #   "area"         → la carga un área interna (Funcionarios). El slug del
    #                    área va en `area`. Es visible entre áreas y puede
    #                    sugerirse a la Agenda de Compromisos (ver me_estado).
    origen = Column(String, default="comunicacion")
    # Slug del área dueña cuando origen='area' (ej. "diyee"). Vacío en el resto.
    area = Column(String, default="")
    # Estado de la sugerencia a la Mesa Ejecutiva (Agenda de Compromisos):
    #   "" (no sugerida) | "pendiente" | "aprobada" | "rechazada".
    # Una actividad de área aprobada aparece en la agenda de la Mesa; el área
    # la sigue pudiendo editar (mismo registro).
    me_estado = Column(String, default="")
    # Solicitud de cobertura a Comunicación: la marca un área al cargar su
    # actividad. Si es True, la actividad se hace visible para Comunicación y
    # Prensa, que evalúa/cubre la solicitud. Independiente de la sugerencia a Mesa.
    solicita_cobertura = Column(Boolean, default=False)
    # --- Visita (sólo lo usa el área BCRlabs) ---
    # Si es_visita=True, la actividad es una visita al laboratorio y se cargan
    # los datos de abajo (cantidad de personas, si requiere varios receptores y
    # si es en inglés / requiere traductor).
    es_visita = Column(Boolean, default=False)
    visita_personas = Column(String, default="")
    visita_varios_receptores = Column(Boolean, default=False)
    visita_ingles = Column(Boolean, default=False)
    # Solicitud de transporte/traslado (la marca Secretaría en las actividades de
    # la Mesa). Si es True, la landing pública muestra "Traslado: Se solicita
    # traslado a cargo de David Cardone".
    solicita_transporte = Column(Boolean, default=False)
    # Indicaciones libres del traslado (las escribe Secretaría cuando pide
    # transporte): horario/lugar de salida, "a confirmar", etc. Las ve David
    # (rol 'traslados') en su vista. No es público.
    traslado_indicaciones = Column(String, default="")
    # "Participa (por Mesa Ejecutiva)": quiénes participan por la Mesa. Lo carga
    # Secretaría en las actividades de área (va debajo de `participants`, que es
    # el "Participa por el área"). Es público (aparece en la landing).
    participants_me = Column(String, default="")
    # Notas internas de Secretaría (sección INTERNO · Secretaría). Análogo a
    # comunicacion_notes pero del lado de Secretaría. No es público.
    sec_notes = Column(String, default="")
    # Notas internas de Comunicación sobre la actividad (ej: "va a haber mucha
    # gente, llegar temprano"). Sólo las ve Comunicación — separadas de
    # `observations`, que es un campo de Datos Generales (de Secretaría).
    comunicacion_notes = Column(String, default="")
    # --- Campos exclusivos de Secretaría (sección "Estado" del form) ---
    # Estado de avance: "Pendiente" | "En Proceso" | "Avanzado" | "Finalizado".
    # Alimenta el semáforo (barra de color) del listado de Secretaría.
    estado = Column(String, default="Pendiente")
    # Responsable del evento por el lado de Secretaría (distinto del operativo
    # `responsible`, que es quién lo cubre en Comunicación). Si es "Otro", el
    # nombre va en sec_responsible_other.
    sec_responsible = Column(String, default="")
    sec_responsible_other = Column(String, default="")
    # Archivo adjunto (DOC/DOCX/PDF/JPG/PNG). Lo sube Secretaría; Comunicación lo
    # ve/descarga (solo lectura). No aparece en la landing pública.
    attachment_url = Column(String, default="")
    attachment_name = Column(String, default="")
    # Soft-delete: al "eliminar" una actividad NO se borra el registro, se marca
    # como archivada (queda en la vista "Archivados", recuperable). archived_at es
    # el timestamp ISO UTC de cuándo se archivó. Las actividades archivadas se
    # excluyen de todas las vistas activas (lista, landing, newsletter, bot).
    archived = Column(Boolean, default=False)
    archived_at = Column(String, default="")
    # "Ocultar de mi vista" — SÓLO afecta la vista de Comunicación. A diferencia de
    # `archived` (soft-delete global que saca la actividad de TODAS las superficies),
    # esto sólo la saca del listado activo de Comunicación: la actividad sigue viva
    # para Secretaría, las áreas, la landing pública y el bot. Lo usa Comunicación
    # para descartar de su listado duplicados o actividades de Secretaría/áreas que
    # no le interesan, sin tocar el registro de nadie. Recuperable desde la pestaña
    # "Ocultas" (dentro de Archivados). Es a nivel del rol (todo Comunicación la ve
    # oculta), no por usuario. oculta_comunicacion_at = timestamp ISO UTC.
    oculta_comunicacion = Column(Boolean, default=False)
    oculta_comunicacion_at = Column(String, default="")

    # Timestamp ISO UTC del último cambio (alta/edición/archivado/restore). Lo usa
    # el endpoint /actividades/stamp para que el cliente sólo recargue la lista
    # cuando algo cambió (en vez de traerla entera cada 20s).
    updated_at = Column(String, default="")

    # --- Auditoría interna (NO se expone en la app) ---------------------------
    # Quién creó y quién modificó por última vez la actividad. Guardamos el email
    # del usuario (login individual) o el rol (ej. "area:diyee") si no hay usuario.
    # A propósito NO están en ActivityBase/ActivityOut: el frontend nunca los
    # recibe. Sólo se consultan por un endpoint sólo-admin cuando hace falta.
    created_by = Column(String, default="")
    updated_by = Column(String, default="")

# Pydantic Models (API Validation)
class ActivityBase(BaseModel):
    id: str
    date: str
    time: str
    end_date: Optional[str] = ""
    end_time: Optional[str] = ""
    title: str
    description: Optional[str] = ""
    location: Optional[str] = ""
    observations: Optional[str] = ""
    responsible: Optional[str] = ""
    external_name: Optional[str] = ""
    channels: List[str] = []
    done: Optional[bool] = False
    drive_bcr: Optional[str] = ""
    drive_santiago: Optional[str] = ""
    copy_instagram: Optional[str] = ""
    copy_linkedin: Optional[str] = ""
    participants: Optional[str] = ""
    story_type: Optional[str] = "Video"
    conectados_title: Optional[str] = ""
    conectados_text: Optional[str] = ""
    is_custom: Optional[bool] = False
    order_index: Optional[int] = 0
    image_url: Optional[str] = ""
    block_type: Optional[str] = None  # "fixed" | "variable" | None
    origen: Optional[str] = "comunicacion"  # "secretaria" | "comunicacion" | "area"
    area: Optional[str] = ""  # slug del área dueña cuando origen='area'
    me_estado: Optional[str] = ""  # "" | "pendiente" | "aprobada" | "rechazada"
    solicita_cobertura: Optional[bool] = False  # el área pide cobertura a Comunicación
    es_visita: Optional[bool] = False            # BCRlabs: la actividad es una visita
    visita_personas: Optional[str] = ""
    visita_varios_receptores: Optional[bool] = False
    visita_ingles: Optional[bool] = False
    solicita_transporte: Optional[bool] = False  # Secretaría: pide traslado
    traslado_indicaciones: Optional[str] = ""     # detalles del traslado (los ve David)
    participants_me: Optional[str] = ""  # "Participa (por Mesa Ejecutiva)"
    sec_notes: Optional[str] = ""         # Notas internas · Secretaría
    comunicacion_notes: Optional[str] = ""
    estado: Optional[str] = "Pendiente"
    sec_responsible: Optional[str] = ""
    sec_responsible_other: Optional[str] = ""
    attachment_url: Optional[str] = ""
    attachment_name: Optional[str] = ""
    archived: Optional[bool] = False
    archived_at: Optional[str] = ""
    oculta_comunicacion: Optional[bool] = False       # oculta sólo en la vista de Comunicación
    oculta_comunicacion_at: Optional[str] = ""

class ActivityCreate(ActivityBase):
    pass

class ActivityUpdate(BaseModel):
    date: Optional[str] = None
    time: Optional[str] = None
    end_date: Optional[str] = None
    end_time: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    location: Optional[str] = None
    observations: Optional[str] = None
    responsible: Optional[str] = None
    external_name: Optional[str] = None
    channels: Optional[List[str]] = None
    done: Optional[bool] = None
    drive_bcr: Optional[str] = None
    drive_santiago: Optional[str] = None
    copy_instagram: Optional[str] = None
    copy_linkedin: Optional[str] = None
    participants: Optional[str] = None
    story_type: Optional[str] = None
    conectados_title: Optional[str] = None
    conectados_text: Optional[str] = None
    is_custom: Optional[bool] = None
    order_index: Optional[int] = None
    image_url: Optional[str] = None
    block_type: Optional[str] = None
    origen: Optional[str] = None
    area: Optional[str] = None
    me_estado: Optional[str] = None
    solicita_cobertura: Optional[bool] = None
    es_visita: Optional[bool] = None
    visita_personas: Optional[str] = None
    visita_varios_receptores: Optional[bool] = None
    visita_ingles: Optional[bool] = None
    solicita_transporte: Optional[bool] = None
    traslado_indicaciones: Optional[str] = None
    participants_me: Optional[str] = None
    sec_notes: Optional[str] = None
    comunicacion_notes: Optional[str] = None
    estado: Optional[str] = None
    sec_responsible: Optional[str] = None
    sec_responsible_other: Optional[str] = None
    attachment_url: Optional[str] = None
    attachment_name: Optional[str] = None

class ActivityOut(ActivityBase):
    class Config:
        from_attributes = True


# Salida acotada para la landing pública de la Agenda de Compromisos.
# Sólo expone los Datos Generales — NO los campos operativos (responsable,
# canales, copies, links, realizado) ni las notas internas de Comunicación.
# Es deliberadamente angosto: la landing es pública (token en la URL) y no debe
# filtrar nada de uso interno.
class CompromisoPublicOut(BaseModel):
    id: str
    date: str
    time: str
    end_date: Optional[str] = ""
    end_time: Optional[str] = ""
    title: str
    description: Optional[str] = ""
    location: Optional[str] = ""
    observations: Optional[str] = ""
    participants: Optional[str] = ""
    participants_me: Optional[str] = ""  # "Participa (por Mesa Ejecutiva)"
    # Dueño: para la vista "Agenda completa" (Mesa + áreas), etiquetar de quién
    # es cada actividad. origen ∈ secretaria|area; area = slug del área.
    origen: Optional[str] = ""
    area: Optional[str] = ""
    # Adjunto: se expone en la pública como "Ver Información Adicional". OJO: esto
    # hace el archivo descargable por cualquiera con el link público (token).
    attachment_url: Optional[str] = ""
    attachment_name: Optional[str] = ""

    class Config:
        from_attributes = True

# Vista de "Traslados" (David Cardone). Listado read-only y ACOTADO: sólo lo que
# David necesita para prestar el servicio de traslado (cuándo, dónde, qué). NO
# expone campos operativos ni notas internas.
class TrasladoOut(BaseModel):
    id: str
    date: str
    time: str
    end_date: Optional[str] = ""
    end_time: Optional[str] = ""
    title: str
    location: Optional[str] = ""
    participants: Optional[str] = ""
    participants_me: Optional[str] = ""
    traslado_indicaciones: Optional[str] = ""

    class Config:
        from_attributes = True


class GenerateCopyRequest(BaseModel):
    mode: str  # 'ig' | 'li' | 'newsletter_block'
    title: str
    description: Optional[str] = ""
    observations: Optional[str] = ""
    participants_enriched: Optional[str] = ""
    # newsletter_block: texto base del que se parte (LinkedIn, Instagram, o
    # info cruda de la actividad — el front decide la prioridad).
    base_text: Optional[str] = ""
    base_source: Optional[str] = ""  # 'linkedin' | 'instagram' | 'basic'


class CopyChatMessage(BaseModel):
    role: str          # 'user' | 'assistant'
    content: str


class CopyChatRequest(BaseModel):
    # Conversación del asistente de copy (chat embebido). El cliente manda el
    # historial; el server antepone el skill + ejemplos reales y el contexto.
    messages: List[CopyChatMessage] = []
    contexto: Optional[str] = ""   # datos de la actividad (título, descripción, lugar, etc.)


class ConectadosAsistente(BaseModel):
    # Un presente elegido en el selector de personas del asistente de Conectados.
    nombre: str
    cargo: Optional[str] = ""   # cargo YA resuelto a mostrar (ej. "Directivo", "Secretario")
    rango: Optional[int] = 50   # orden jerárquico (menor = más arriba)


class ConectadosChatRequest(BaseModel):
    # Asistente del copy de Conectados/LinkedIn: parte del copy de IG (idéntico)
    # y le suma el bloque de presencias con los asistentes elegidos.
    messages: List[CopyChatMessage] = []
    ig_copy: Optional[str] = ""           # copy de Instagram ya completo (va arriba, igual)
    asistentes: List[ConectadosAsistente] = []
    contexto: Optional[str] = ""          # datos de la actividad


# Efemérides y Aniversarios (recurrentes anuales — sin año)
class Efemeride(Base):
    __tablename__ = "efemerides"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    mes = Column(Integer, nullable=False)
    dia = Column(Integer, nullable=False)
    tipo = Column(String, default="Efeméride")  # "Efeméride" | "Aniversario"
    motivo = Column(String, nullable=False)
    # Sólo para Aniversarios: True = la entidad integra el Consejo Directivo de la
    # BCR, así que se la saluda en X + Instagram. False = se la saluda sólo en X.
    # El front muestra la etiqueta "(X)" / "(X + IG)" según este flag.
    consejo_directivo = Column(Boolean, default=False)


class EfemerideBase(BaseModel):
    mes: int
    dia: int
    tipo: str = "Efeméride"
    motivo: str
    consejo_directivo: bool = False  # Aniversario de entidad del Consejo Directivo → X + IG


class EfemerideCreate(EfemerideBase):
    pass


class EfemerideUpdate(BaseModel):
    mes: Optional[int] = None
    dia: Optional[int] = None
    tipo: Optional[str] = None
    motivo: Optional[str] = None
    consejo_directivo: Optional[bool] = None


class EfemerideOut(EfemerideBase):
    id: int

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Newsletter Conectados — settings de "edición actual" (singleton).
# Define el rango temporal que enmarca la edición que se está armando.
# Las actividades del canal Conectados que caen en [start_at, end_at] se
# muestran en la pestaña; las que quedan afuera, no. Bloques fijos y
# variables (is_custom) no se filtran por rango.
# ---------------------------------------------------------------------------
class NewsletterSettings(Base):
    __tablename__ = "newsletter_settings"

    # id fijo en 1 — solo hay una fila. Más simple que un kv genérico.
    id = Column(Integer, primary_key=True, default=1)
    # ISO 8601: "YYYY-MM-DDTHH:MM" (compatible con datetime-local del browser).
    edition_start_at = Column(String, nullable=False)
    edition_end_at = Column(String, nullable=False)


class NewsletterSettingsOut(BaseModel):
    edition_start_at: str
    edition_end_at: str

    class Config:
        from_attributes = True


class NewsletterSettingsUpdate(BaseModel):
    edition_start_at: str
    edition_end_at: str
