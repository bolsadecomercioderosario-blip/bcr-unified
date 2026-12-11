/*
 * DATOS DEL MICROSITIO — esto es lo único que hay que editar para actualizar contenidos.
 *
 * Cada tarea:
 *   id          identificador único, en minúsculas y con guiones (se usa en el link: index.html#id)
 *   titulo      nombre de la tarea
 *   categoria   id de una de las CATEGORIAS de abajo
 *   descripcion una línea que aclara para quién es o qué cubre
 *   videoUrl    URL COMPLETA (https://…) del video. Vacío "" si todavía no hay video. Acepta:
 *                 - Cloudinary: link directo al .mp4  ->  se muestra en un <video controls>
 *                 - Google Drive: https://drive.google.com/file/d/ID/preview (o el link /view de compartir)  ->  iframe
 *                 - YouTube (no listado) también funciona
 *   pdfUrl      ruta RELATIVA al PDF, por ejemplo "pdf/tarjeta-rendir.pdf". Vacío "" si no hay PDF.
 *   pasos       (opcional) guía en pantalla: lista de { titulo, texto, img }. img también en ruta relativa.
 *
 * Una tarea sin videoUrl, sin pdfUrl y sin pasos se muestra como "En preparación".
 */
window.CATEGORIAS = [
  { id: "tarjeta",   nombre: "Tarjeta corporativa" },
  { id: "anticipos", nombre: "Anticipos y gastos" },
  { id: "fondo",     nombre: "Fondo fijo" },
  { id: "aprob",     nombre: "Para aprobadores" }
];

window.TAREAS = [
  {
    id: "tarjeta-rendir",
    titulo: "Rendir los gastos de la tarjeta corporativa",
    categoria: "tarjeta",
    descripcion: "Para quien tiene tarjeta corporativa. Tené a mano los comprobantes de cada consumo del mes.",
    videoUrl: "https://drive.google.com/file/d/1R6YQWUXtH_8vKkqttdhY9YJqERQWaLxB/view?usp=sharing",
    pdfUrl: "pdf/tarjeta-rendir.pdf",
    pasos: [
      { titulo: "Abrí la rendición del mes", texto: "En el inicio, buscá el cuadro Rendiciones borrador y hacé clic en la del mes que vas a rendir. Ahí están los consumos de tu tarjeta de ese mes.", img: "img/tarjeta-rendir/paso-1.jpg" },
      { titulo: "Entrá al primer gasto", texto: "Cada consumo aparece como “No adjuntado”. Hacé clic en el lápiz amarillo del primero.", img: "img/tarjeta-rendir/paso-2.jpg" },
      { titulo: "Elegí concepto y centro de costo", texto: "Seleccioná el concepto del gasto y revisá el centro de costo. La fecha y el importe ya vienen cargados desde la tarjeta.", img: "img/tarjeta-rendir/paso-3.jpg" },
      { titulo: "Observación y comprobante", texto: "Escribí una observación breve y adjuntá la foto o el PDF del comprobante.", img: "img/tarjeta-rendir/paso-4.jpg" },
      { titulo: "Aceptar", texto: "Confirmá con Aceptar. El gasto vuelve a la lista con el comprobante adjunto.", img: "img/tarjeta-rendir/paso-5.jpg" },
      { titulo: "Repetí con cada gasto", texto: "Hacé lo mismo con todos los consumos, hasta que ninguno quede como “No adjuntado”.", img: "img/tarjeta-rendir/paso-6.jpg" },
      { titulo: "Revisá y enviá", texto: "Mirá el resumen y hacé clic en Enviar. Con Guardar queda en borrador para seguir después.", img: "img/tarjeta-rendir/paso-7.jpg" }
    ]
  },
  { id: "tarjeta-casos-especiales", titulo: "Gasto personal, no reconocido o sin comprobante", categoria: "tarjeta", descripcion: "Qué marcar en cada caso.", videoUrl: "", pdfUrl: "" },

  { id: "primer-ingreso", titulo: "Primer ingreso y recorrido del inicio", categoria: "anticipos", descripcion: "Qué muestra cada cuadro.", videoUrl: "", pdfUrl: "" },
  { id: "fuera-de-oficina", titulo: "Activar “Fuera de oficina” y delegar", categoria: "anticipos", descripcion: "Para licencias y viajes.", videoUrl: "", pdfUrl: "" },
  { id: "anticipo-pedir", titulo: "Pedir un anticipo y seguir su estado", categoria: "anticipos", descripcion: "Solicitud, historial y cambios.", videoUrl: "", pdfUrl: "" },
  { id: "anticipo-rendir", titulo: "Rendir un anticipo", categoria: "anticipos", descripcion: "Crear la rendición y cargar un gasto.", videoUrl: "", pdfUrl: "" },
  { id: "centros-de-costo", titulo: "Repartir un gasto entre centros de costo", categoria: "anticipos", descripcion: "Porcentajes y favoritos.", videoUrl: "", pdfUrl: "" },
  { id: "gasto-desde-celular", titulo: "Cargar un gasto desde el celular", categoria: "anticipos", descripcion: "Escanear el comprobante con la app.", videoUrl: "", pdfUrl: "" },
  { id: "comprobantes-desde-web", titulo: "Subir comprobantes desde la web", categoria: "anticipos", descripcion: "Y sumarlos a una rendición.", videoUrl: "", pdfUrl: "" },
  { id: "rendicion-rechazada", titulo: "Corregir y reenviar una rendición rechazada", categoria: "anticipos", descripcion: "Copiar, ajustar y volver a enviar.", videoUrl: "", pdfUrl: "" },

  { id: "fondo-fijo-vale", titulo: "Entregar un vale, rendirlo y enviar la rendición", categoria: "fondo", descripcion: "Para responsables de fondo fijo.", videoUrl: "", pdfUrl: "" },

  { id: "aprobar-rendicion", titulo: "Aprobar o rechazar una rendición", categoria: "aprob", descripcion: "Revisar gastos, comprobantes y dejar el motivo.", videoUrl: "", pdfUrl: "" }
];
