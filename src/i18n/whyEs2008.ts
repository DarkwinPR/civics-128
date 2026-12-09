import { WHY_2025_ES } from './whyEs';

/**
 * Short Spanish explanations ("¿Por qué?") for the 100 questions of the 2008
 * civics test, keyed by the official question number (1–100).
 * When the 2008 question is the same as a 2025 one, the 2025 text is reused
 * so both stay in sync (REUSE_2025 maps 2008 number → 2025 number).
 */
const REUSE_2025: Record<number, number> = {
  1: 2, 2: 3, 3: 4, 5: 6, 7: 7, 8: 9, 9: 11, 11: 12, 12: 13, 15: 17, 16: 18, 17: 19, 18: 21, 19: 22, 20: 23,
  23: 29, 24: 31, 28: 38, 29: 39, 30: 40, 33: 43, 34: 44, 35: 47, 36: 48, 37: 51, 38: 52, 40: 57, 43: 61, 44: 62,
  47: 30, 52: 66, 59: 74, 62: 78, 63: 79, 67: 83, 71: 90, 72: 91, 73: 92, 76: 95, 78: 100, 80: 105, 86: 115,
  87: 117, 94: 119, 95: 120, 96: 121, 97: 122, 98: 123,
};

const OWN: Record<number, string> = {
  4: 'Una enmienda es un cambio o una adición a la Constitución. Para aprobarla se necesitan dos tercios de ambas cámaras del Congreso y la ratificación de tres cuartas partes de los estados.',
  6: 'La Primera Enmienda protege cinco libertades: de expresión, de religión, de reunión, de prensa y de presentar peticiones al gobierno. Basta con nombrar una.',
  10: 'La libertad de religión significa que puedes practicar cualquier religión o ninguna, y el gobierno no puede imponer una religión oficial. La protege la Primera Enmienda.',
  13: 'El gobierno tiene tres ramas: legislativa (el Congreso), ejecutiva (el presidente) y judicial (los tribunales). Puedes nombrar cualquiera de ellas.',
  14: 'Con los pesos y contrapesos y la separación de poderes, cada rama puede limitar a las otras. Por ejemplo, el presidente puede vetar leyes y el Congreso puede anular ese veto.',
  21: 'La Cámara tiene 435 miembros con voto. El número se fijó por ley en 1911 y los escaños se reparten entre los estados según su población.',
  22: 'Los representantes sirven 2 años, así que toda la Cámara se elige cada dos años, en noviembre de los años pares.',
  25: 'Los escaños de la Cámara se reparten según la población de cada estado, que se cuenta en el censo cada 10 años. Más habitantes significa más representantes.',
  26: 'El presidente sirve 4 años y, según la Enmienda 22, solo puede ser elegido dos veces.',
  27: 'La elección presidencial es en noviembre, el martes después del primer lunes, cada cuatro años.',
  31: 'Si faltan el presidente y el vicepresidente, sigue el presidente (Speaker) de la Cámara de Representantes, según la ley de sucesión presidencial.',
  32: 'La Constitución hace al presidente comandante en jefe de las Fuerzas Armadas. Así el ejército queda bajo el mando de un civil elegido por el pueblo.',
  39: 'La Corte Suprema tiene 9 jueces: el presidente de la Corte y ocho jueces asociados. El número lo fija el Congreso y es 9 desde 1869.',
  41: 'La Constitución da al gobierno federal los poderes que afectan a todo el país, como imprimir dinero, declarar la guerra, crear un ejército y firmar tratados con otros países.',
  42: 'Los poderes que la Constitución no da al gobierno federal quedan para los estados (Enmienda 10): por ejemplo, la educación, la policía, los bomberos, las licencias de conducir y el uso del suelo.',
  45: 'Desde mediados del siglo XIX los dos partidos principales son el Demócrata y el Republicano. Hay otros partidos, pero son mucho más pequeños.',
  46: 'El presidente actual pertenece al Partido Republicano. Esta respuesta cambia si cambia el presidente; confírmala en uscis.gov/citizenship/testupdates.',
  48: 'Cuatro enmiendas ampliaron el voto: la 15 (hombres de cualquier raza), la 19 (mujeres), la 24 (sin impuesto para votar) y la 26 (ciudadanos de 18 años o más).',
  49: 'Solo los ciudadanos pueden servir en un jurado y votar en elecciones federales. Son responsabilidades que vienen con la ciudadanía.',
  50: 'Votar en elecciones federales y postularse a un cargo federal son derechos exclusivos de los ciudadanos estadounidenses.',
  51: 'Algunos derechos protegen a todas las personas que viven en el país, sean ciudadanas o no: la libertad de expresión, de reunión, de religión, de petición y el derecho a portar armas.',
  53: 'Al hacerte ciudadano haces el Juramento de Lealtad: renuncias a la lealtad a otros países, prometes defender y obedecer la Constitución y las leyes, y servir al país si se necesita.',
  54: 'Desde la Enmienda 26 (1971), los ciudadanos pueden votar desde los 18 años.',
  55: 'En una democracia todos pueden participar: votando, uniéndose a un partido, ayudando en una campaña, escribiendo a sus representantes o postulándose a un cargo.',
  56: 'El 15 de abril es la fecha límite habitual para enviar la declaración federal de impuestos. Si cae en fin de semana o feriado se pasa al siguiente día hábil, pero la respuesta del examen es April 15.',
  57: 'Los hombres deben inscribirse en el Servicio Selectivo al cumplir 18 años, y a más tardar antes de los 26. Así el país tiene una lista por si alguna vez necesita reclutar.',
  58: 'Muchos colonos vinieron buscando libertad: religiosa, política o económica. Otros escapaban de la persecución en Europa.',
  60: 'Millones de personas de África fueron llevadas a la fuerza a América y vendidas como esclavas. La esclavitud terminó en todo el país en 1865 con la Enmienda 13.',
  61: 'Los colonos pagaban impuestos a Gran Bretaña sin tener representantes en su Parlamento, debían alojar soldados británicos en sus casas y no podían gobernarse a sí mismos.',
  64: 'Las 13 colonias originales estaban en la costa del Atlántico, por ejemplo New Hampshire, Massachusetts, Virginia, New York y Georgia. Basta con nombrar tres.',
  65: 'En 1787, delegados de los estados se reunieron en Filadelfia y escribieron la Constitución para reemplazar los Artículos de la Confederación.',
  66: 'La Constitución se escribió en 1787, en Filadelfia, y entró en vigor en 1789.',
  68: 'Benjamin Franklin fue diplomático en Francia, el miembro de mayor edad de la Convención Constitucional, el primer director general de Correos y autor del "Almanaque del pobre Richard".',
  69: 'A George Washington se le llama "Padre de la Patria" porque dirigió el Ejército Continental en la Guerra de Independencia y fue el primer presidente.',
  70: 'George Washington fue el primer presidente, de 1789 a 1797. Se retiró después de dos mandatos.',
  74: 'La causa principal de la Guerra Civil fue la esclavitud. También hubo diferencias económicas entre el Norte y el Sur y desacuerdos sobre los derechos de los estados.',
  75: 'Abraham Lincoln dirigió al país durante la Guerra Civil, mantuvo unida a la Unión y firmó la Proclamación de Emancipación en 1863.',
  77: 'Susan B. Anthony luchó por los derechos de las mujeres, sobre todo por el derecho al voto. La Enmienda 19 (1920), que dio el voto a las mujeres, se conoce como la "Enmienda Susan B. Anthony".',
  79: 'Woodrow Wilson era presidente durante la Primera Guerra Mundial. Estados Unidos entró en esa guerra en 1917.',
  81: 'En la Segunda Guerra Mundial, Estados Unidos luchó contra las potencias del Eje: Japón, Alemania e Italia. Entró en la guerra después del ataque a Pearl Harbor en 1941.',
  82: 'Dwight D. Eisenhower fue general en la Segunda Guerra Mundial y dirigió el desembarco de Normandía (Día D) en 1944. Después fue presidente de 1953 a 1961.',
  83: 'Durante la Guerra Fría (1947–1991), la principal preocupación de Estados Unidos fue la expansión del comunismo, encabezado por la Unión Soviética.',
  84: 'El movimiento por los derechos civiles, en las décadas de 1950 y 1960, luchó para terminar con la segregación y la discriminación racial.',
  85: 'Martin Luther King Jr. dirigió el movimiento por los derechos civiles. Luchó sin violencia por la igualdad de todos los estadounidenses; su discurso más famoso es "I Have a Dream" (1963).',
  88: 'Los dos ríos más largos de Estados Unidos son el Missouri y el Mississippi. El Missouri desemboca en el Mississippi, que llega al Golfo de México.',
  89: 'La costa oeste de Estados Unidos (California, Oregon y Washington) da al océano Pacífico.',
  90: 'La costa este, donde estaban las 13 colonias originales, da al océano Atlántico.',
  91: 'Estados Unidos tiene territorios que no son estados: Puerto Rico, las Islas Vírgenes, Samoa Americana, las Islas Marianas del Norte y Guam.',
  92: 'Trece estados limitan con Canadá, entre ellos Maine, New York, Michigan, Minnesota, Montana, Washington y Alaska. Basta con nombrar uno.',
  93: 'Cuatro estados limitan con México: California, Arizona, New Mexico y Texas.',
  99: 'El Día de la Independencia es el 4 de julio, porque ese día de 1776 se aprobó la Declaración de Independencia.',
  100: 'Hay 11 feriados federales, como Año Nuevo, el Día de los Caídos, Juneteenth, el Día de la Independencia, el Día del Trabajo, Acción de Gracias y Navidad.',
};

export const WHY_2008_ES: Record<number, string> = Object.fromEntries(
  Array.from({ length: 100 }, (_, i) => i + 1)
    .map((n) => [n, OWN[n] ?? WHY_2025_ES[REUSE_2025[n] ?? -1]] as const)
    .filter((entry): entry is readonly [number, string] => Boolean(entry[1])),
);
