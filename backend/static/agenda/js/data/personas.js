// Base de personas para el asistente de copy de Conectados / LinkedIn.
// Fuente: Doc público de cargos BCR + listado de Autoridades (bcr.com.ar).
//
// Campos de cada persona:
//   n  = nombre (como aparece en el copy)
//   c  = cargo real (lo que se muestra en el buscador)
//   dc = cargo a usar EN EL COPY si difiere de `c` (ej. los del Consejo que no
//        son Presidencia/Vice/Secretaría van como "Directivo"/"Directiva")
//   r  = rango jerárquico (menor = más arriba; para ordenar el bloque)
//   g  = grupo (para separar en el buscador)
//
// Regla de cargo confirmada: solo Presidente, Vicepresidente 1°/2° y Secretario
// conservan su título del Consejo; Prosecretarios, Tesorero, Protesoreros y
// Vocales (titulares y suplentes) van como "Directivo/a". El staff conserva su
// cargo funcional. Editá/añadí personas acá cuando cambien las autoridades.

export const PERSONAS = [
  // ── BCR · Consejo Directivo ──────────────────────────────────────────────
  { n: 'Pablo Bortolato',          c: 'Presidente',          r: 1,  g: 'BCR · Consejo' },
  { n: 'Jorge Tanoni',             c: 'Vicepresidente 1ro',  r: 2,  g: 'BCR · Consejo' },
  { n: 'Javier Gastaudo',          c: 'Vicepresidente 2do',  r: 3,  g: 'BCR · Consejo' },
  { n: 'Miguel Simioni',           c: 'Secretario',          r: 4,  g: 'BCR · Consejo' },
  { n: 'Mayra Boglich',            c: 'Prosecretaria 1ra',   dc: 'Directiva', r: 5, g: 'BCR · Consejo' },
  { n: 'Fabio Morón',              c: 'Prosecretario 2do',   dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Sebastián Bottallo',       c: 'Tesorero',            dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Tomás Rodríguez Ansaldi',  c: 'Protesorero 1ro',     dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Julio Roldán',             c: 'Protesorero 2do',     dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Pablo Cechi',              c: 'Vocal Titular',       dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Gustavo Badosa',           c: 'Vocal Titular',       dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Ivo Blanc',                c: 'Vocal Titular',       dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'María Belén Fraga',        c: 'Vocal Titular',       dc: 'Directiva', r: 5, g: 'BCR · Consejo' },
  { n: 'Mauro Venturi',            c: 'Vocal Suplente',      dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Ivanna Sandoval',          c: 'Vocal Suplente',      dc: 'Directiva', r: 5, g: 'BCR · Consejo' },
  { n: 'Santiago Gamulín',         c: 'Vocal Suplente',      dc: 'Directivo', r: 5, g: 'BCR · Consejo' },
  { n: 'Andrés Sebben',            c: 'Vocal Suplente',      dc: 'Directivo', r: 5, g: 'BCR · Consejo' },

  // ── BCR · Dirección Ejecutiva y Direcciones ──────────────────────────────
  { n: 'Javier Cervio',   c: 'Director Ejecutivo', r: 6, g: 'BCR · Staff' },
  { n: 'Andrés Williams',  c: 'Director de Relaciones Institucionales', r: 7, g: 'BCR · Staff' },
  { n: 'Miguel Fattore',   c: 'Director de Administración y Finanzas', r: 7, g: 'BCR · Staff' },
  { n: 'Julio Calzada',    c: 'Director de Informaciones y Estudios Económicos', r: 7, g: 'BCR · Staff' },

  // ── BCR · Gerencias ──────────────────────────────────────────────────────
  { n: 'Anaclara Dalla Valle', c: 'Gerenta de Fundación, Sostenibilidad y Comunicación', r: 8, g: 'BCR · Staff' },
  { n: 'Emilce Terré',    c: 'Gerente de la Dirección de Informaciones y Estudios Económicos', r: 8, g: 'BCR · Staff' },
  { n: 'Ariel Soso',      c: 'Gerente de BCRlabs', r: 8, g: 'BCR · Staff' },
  { n: 'Tamara Echen',    c: 'Gerente de BCR Personas', r: 8, g: 'BCR · Staff' },
  { n: 'Manuel Clariá',   c: 'Gerente de Servicios', r: 8, g: 'BCR · Staff' },
  { n: 'Darío Biolatto',  c: 'Gerente de Servicios Digitales', r: 8, g: 'BCR · Staff' },
  { n: 'Oscar Freddi',    c: 'Gerente de Legales y Secretario del TRIAR', r: 8, g: 'BCR · Staff' },
  { n: 'Ingrid Drago',    c: 'Manager de BCR Innova', r: 8, g: 'BCR · Staff' },

  // ── BCR · Jefaturas ──────────────────────────────────────────────────────
  { n: 'Jorge Magariños', c: 'Jefe de Gestión Institucional', r: 9, g: 'BCR · Staff' },
  { n: 'Sol Biglia',      c: 'Jefa de Asociados', r: 9, g: 'BCR · Staff' },
  { n: 'Bruno Ferrari',   c: 'Jefe de la DIyEE', r: 9, g: 'BCR · Staff' },
  { n: 'Cristian Russo',  c: 'Jefe de GEA', r: 9, g: 'BCR · Staff' },
  { n: 'Jimena Riggio',   c: 'Jefa de Legales y Mercados', r: 9, g: 'BCR · Staff' },
  { n: 'Alejandro Rimini', c: 'Jefe de Promoción y Servicios', r: 9, g: 'BCR · Staff' },
  { n: 'Valeria Chiesa',  c: 'Jefa de BCR Capacita', r: 9, g: 'BCR · Staff' },
  { n: 'César Olsina',    c: 'Subgerente Operativo de BCRlabs', r: 9, g: 'BCR · Staff' },

  // ── BCR · Líderes / Especialistas / Analistas ────────────────────────────
  { n: 'Guido D’Angelo',        c: 'Líder de Mercados de Capitales y Servicios Estratégicos', r: 10, g: 'BCR · Staff' },
  { n: 'Tomás Rodríguez Zurro', c: 'Líder de Inteligencia Económica', r: 10, g: 'BCR · Staff' },
  { n: 'Eugenia Levit',   c: 'Líder de Legales', r: 10, g: 'BCR · Staff' },
  { n: 'Nicolás García',  c: 'Líder de Fundación BCR', r: 10, g: 'BCR · Staff' },
  { n: 'Lara Svendsen',   c: 'Especialista en Innovación', r: 11, g: 'BCR · Staff' },
  { n: 'Facundo Giménez', c: 'Especialista de Legales', r: 11, g: 'BCR · Staff' },
  { n: 'Arturo Tuells',   c: 'Analista de Innovación', r: 11, g: 'BCR · Staff' },
  { n: 'Belén Maldonado', c: 'Analista de Mercados', r: 11, g: 'BCR · Staff' },
  { n: 'Franco Ramseyer', c: 'Analista', r: 11, g: 'BCR · Staff' },
  { n: 'Ignacio Blotta',  c: 'Analista de Legales', r: 11, g: 'BCR · Staff' },
  { n: 'Matías Contardi', c: 'Coordinador de Análisis de Mercados', r: 11, g: 'BCR · Staff' },
  { n: 'Marina Barletta', c: 'Analista Senior de GEA', r: 11, g: 'BCR · Staff' },
  { n: 'Alfredo Sesé',    c: 'Coordinador de la Comisión de Infraestructura, Transporte e Hidrovía', r: 11, g: 'BCR · Staff' },
  { n: 'Patricia Bergero', c: 'Asesora', r: 11, g: 'BCR · Staff' },
  { n: 'Carina Frattini', c: 'Secretaria Técnica de Desarrollo Regional', r: 11, g: 'BCR · Staff' },

  // ── Cámara Arbitral de Cereales / Centro de Corredores ───────────────────
  { n: 'Gonzalo Almeyda',  c: 'Presidente de la Cámara Arbitral de Cereales', r: 20, g: 'Entidades' },
  { n: 'Carlos Reynares',  c: 'Vicepresidente de la CAC y Presidente del Centro de Corredores de Rosario', r: 20, g: 'Entidades' },
  { n: 'Lucas Ficosecco',  c: 'Secretario de la Cámara Arbitral de Cereales', r: 20, g: 'Entidades' },
  { n: 'Agustín Destefani', c: 'Camarista', r: 20, g: 'Entidades' },
  { n: 'Eduardo Arancibia', c: 'Camarista', r: 20, g: 'Entidades' },
  { n: 'Luis María López', c: 'Gerente de la Cámara Arbitral de Cereales', r: 20, g: 'Entidades' },
  { n: 'Daniel Boglione',  c: 'Vicepresidente del Centro de Corredores de Rosario', r: 20, g: 'Entidades' },
  { n: 'Yanina Forgia',    c: 'Representante Institucional', r: 20, g: 'Entidades' },
  { n: 'Sofía Rinesi',     c: 'Especialista Jurídica', r: 20, g: 'Entidades' },

  // ── Presidentes de entidades participantes (externos) ────────────────────
  { n: 'Fernando Tanoni',  c: 'Presidente de la Cámara Arbitral de Aceites Vegetales y Subproductos', r: 21, g: 'Entidades' },
  { n: 'Andrés Ponte',     c: 'Presidente de A3 Mercados', r: 21, g: 'Entidades' },
  { n: 'Alberto Curado',   c: 'Presidente del Mercado Argentino de Valores (MAV)', r: 21, g: 'Entidades' },
  { n: 'Raúl Milano',      c: 'Presidente de ROSGAN', r: 21, g: 'Entidades' },
  { n: 'Juan Fabricio Silvestri', c: 'Presidente de Argentina Clearing y Registro', r: 21, g: 'Entidades' },
  { n: 'Rodolfo Rossi',    c: 'Presidente de ACSOJA', r: 21, g: 'Entidades' },
  { n: 'Luis Urrutia',     c: 'Presidente de MAIZAR', r: 21, g: 'Entidades' },
  { n: 'Ricardo Fernández Pancelli', c: 'Presidente de ASA', r: 21, g: 'Entidades' },
  { n: 'Marcelo Torres',   c: 'Presidente de AAPRESID', r: 21, g: 'Entidades' },
  { n: 'Lisandro Nasini',  c: 'Presidente de la Cámara de Agentes y Sociedades de Bolsa de Rosario', r: 21, g: 'Entidades' },
  { n: 'Félix Redolfi',    c: 'Presidente de la Sociedad Gremial de Acopiadores de Granos', r: 21, g: 'Entidades' },
  { n: 'Gustavo Idígoras', c: 'Presidente de CIARA-CEC', r: 21, g: 'Entidades' },
  { n: 'Nicolás Pino',     c: 'Presidente de la Sociedad Rural Argentina', r: 21, g: 'Entidades' },
  { n: 'Carlos Castagnani', c: 'Presidente de Confederaciones Rurales Argentinas', r: 21, g: 'Entidades' },
  { n: 'Gustavo Rodríguez', c: 'Presidente de Rosario Administradora Sociedad Fiduciaria', r: 21, g: 'Entidades' },
];

// Devuelve el cargo a usar en el copy (aplica la regla de "Directivo/a").
export function cargoCopy(p) { return p.dc || p.c || ''; }
