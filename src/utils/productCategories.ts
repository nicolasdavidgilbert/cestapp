import { normalizeText } from '@/src/utils/searchText'

/**
 * Supermarket sections, in the order one usually walks them, with the words
 * that give them away. Write singular words, without "de", "con", "la"…
 * Accents and capitals do not matter. A longer entry beats a shorter one that
 * starts at the same word: "tomate frito" is not found among the vegetables.
 */
const SECTIONS = [
  {
    id: 'produce',
    label: 'Fruta y verdura',
    words: `fruta, verdura, hortaliza, vegetal, frutería, verdulería, aguacate, ajo, albahaca, albaricoque, alcachofa, apio, arándano, frambuesa, mora, fruto rojo, batata, boniato, berenjena, berro, brócoli, brote, brot, bubango, calabacín, calabaza, canónigo, cebolla, cebolleta, cebollino, cereza, champiñón, seta, chirimoya, ciruela, cilantro, clementina, coco, col, coliflor, repollo, lombarda, endibia, escarola, espárrago, espinaca, acelga, fresa, fresón, granada, guayaba, habichuela, judía verde, higo, hierbabuena, jengibre, kiwi, lechuga, lima, limón, mandarina, mango, manzana, maracuyá, melocotón, melón, membrillo, nabo, naranja, nectarina, níspero, papa, patata, papaya, paraguayo, pepino, pera, perejil, pimiento, piña, pitahaya, plátano, banana, pomelo, puerro, rábano, remolacha, rúcula, mazorca, sandía, tomate, uva, yuca, zanahoria, ensalada`,
  },
  {
    id: 'meat',
    label: 'Carne',
    words: `carne, carnicería, pollo, pollito, pavo, pechuga, muslo, contramuslo, alita, ternera, cerdo, cochino, hueso, cordero, cabrito, cabra, conejo, vaca, buey, lomo, solomillo, chuleta, chuletón, costilla, entrecot, filete, bistec, picadillo, hamburguesa, albóndiga, panceta, secreto, morcillo, hígado, salchicha fresca, chistorra, morcilla`,
  },
  {
    id: 'fish',
    label: 'Pescado y marisco',
    words: `pescado, pescadería, marisco, salmón, merluza, bacalao, dorada, lubina, sardina, boquerón, trucha, rape, lenguado, cherne, vieja, sama, caballa, pez, gamba, langostino, camarón, calamar, chipirón, pota, pulpo, choco, sepia, mejillón, almeja, berberecho, cangrejo, surimi, palito cangrejo, gula, ahumado, caracol`,
  },
  {
    id: 'deli',
    label: 'Embutidos',
    words: `embutido, chacina, charcutería, fiambre, jamón, chorizo, salchichón, salami, mortadela, lomo embuchado, lomo adobado, pechuga pavo, fiambre pavo, pavo loncha, taco jamón, bacon, beicon, salchicha, fuet, sobrasada, cecina, pepperoni, paté, chopped`,
  },
  {
    id: 'dairy',
    label: 'Lácteos y huevos',
    words: `lácteo, leche, yogur, yogurt, yoghourt, kéfir, queso, quesito, mantequilla, margarina, nata, huevo, clara, natilla, flan, cuajada, mousse, postre, gelatina, arroz leche, batido, actimel, danonino, petit suisse, danone, activia, alpro, filadelfia, philadelphia, parmesano, mozzarella, gouda, edam, cheddar, feta, burrata, ricotta, mascarpone, requesón, crème fraîche, cremefreache, bebida avena, bebida soja, bebida almendra, bebida vegetal, leche avena, tofu`,
  },
  {
    id: 'bakery',
    label: 'Panadería',
    words: `pan, panadería, panecillo, barra pan, baguette, chapata, bollo, bollería, mollete, brioche, croissant, cruasán, magdalena, sobado, bizcocho, donut, ensaimada, palmera, napolitana, tostada, biscote, pan rallado, fajita, tortilla trigo, tortilla maíz, tortilla fajita, tortilla mexicana, wrap, sándwich, tarta, pastel, empanada, churro`,
  },
  {
    id: 'breakfast',
    label: 'Desayuno y dulces',
    words: `desayuno, café, descafeinado, té, infusión, manzanilla, poleo, tila, cacao, cola cao, colacao, nesquik, nescafé, cereal, muesli, granola, avena, galleta, mermelada, miel, sirope, nutella, nocilla, crema cacao, crema cacahuete, mantequilla cacahuete, crema avellana, cápsula, huevo chocolate, chocolate, chocolatina, bombón, caramelo, chicle, chuche, chuchería, gominola, golosina, conguito, piruleta, turrón, mazapán, polvorón, regaliz, pastilla menta, chips ahoy, oreo, knoppers, kinder, kit kat, donette, barrita, tortita`,
  },
  {
    id: 'pantry',
    label: 'Despensa',
    words: `aceite, vinagre, sal, azúcar, edulcorante, sacarina, stevia, harina, gofio, maicena, levadura, bicarbonato, arroz, pasta, macarrón, espagueti, tallarín, fideo, espiral, ñoqui, lasaña placa, placa lasaña, cuscús, couscous, quinoa, lenteja, garbanzo, judía, alubia, frijol, legumbre, soja, atún, melva, anchoa, sardina lata, sardinilla, mejillón lata, conserva, lata, aceituna, pepinillo, alcaparra, encurtido, maíz, guisante, millo, tomate frito, tomate triturado, tomate lata, tomate concentrado, tomate seco, salsa, ketchup, kétchup, mayonesa, mostaza, alioli, mojo, pesto, tabasco, caldo, avecrem, sopa, puré, especia, orégano, comino, pimentón, pimienta, canela, curry, laurel, tomillo, romero, cúrcuma, colorante, azafrán, vainilla, crema verdura, crema calabacín, crema calabaza, crema champiñón, mejillón escabeche, leche condensada, leche evaporada, leche coco, nata coco, potito, papilla, pan molido, ajo polvo, cebolla polvo, cebolla frita`,
  },
  {
    id: 'snacks',
    label: 'Aperitivos',
    words: `aperitivo, snack, papa frita, patata frita, papa perrito, papa bolsa, patata bolsa, papa paja, patata paja, chip, nacho, dorito, cheeto, pringle, lay, palomita, fruto seco, almendra, anacardo, cacahuete, manise, nuez, avellana, pistacho, pipa, kiko, pasa, dátil, gusanito, regañá, pico, palito pan, galleta salada, cracker`,
  },
  {
    id: 'frozen',
    label: 'Congelados y preparados',
    words: `congelado, helado, hielo, polo, pizza, lasaña, croqueta, empanadilla, nugget, san jacobo, flamenquín, varita, hamburguesa vegetal, gazpacho, salmorejo, hummus, guacamole, tortilla, tortilla patata, tortilla papa, ensaladilla, sushi, plato preparado, comida preparada, canelón`,
  },
  {
    id: 'drinks',
    label: 'Bebidas',
    words: `bebida, agua, refresco, zumo, zumito, jugo, juguito, coca cola, cocacola, pepsi, fanta, sprite, seven up, aquarius, nestea, acuarius, isotónica, red bull, monster, tónica, gaseosa, limonada, clipper, cerveza, vino, cava, champán, sidra, sangría, tinto verano, vermut, ron, ginebra, whisky, vodka, tequila, licor, horchata, kombucha`,
  },
  {
    id: 'personal-care',
    label: 'Higiene',
    words: `higiene, champú, acondicionador, mascarilla, gel, jabón, jaboncillo, desodorante, colonia, perfume, crema, crema mano, crema solar, crema facial, crema hidratante, leche corporal, protector solar, aloe, aftersun, aceite corporal, agua micelar, agua oxigenada boca, tónico, sérum, maquillaje, pintalabio, rímel, quitaesmalte, pintauña, pasta diente, pasta dental, dentífrico, cepillo diente, hilo dental, colutorio, enjuague bucal, listerine, cuchilla, maquinilla, espuma afeitar, espuma pelo, gomina, cera depilatoria, laca, tinte, compresa, tampón, salvaslip, salva slip, copa menstrual, pañal, toallita, bastoncillo, disco algodón, algodón, pañuelo, hanky, kleenex, clínex, papel higiénico, papel baño, papel wc, peine, esponja baño, esponja ducha, h&s, preservativo, condón`,
  },
  {
    id: 'cleaning',
    label: 'Limpieza',
    words: `limpieza, limpiador, limpiar, detergente, suavizante, lejía, amoniaco, quitamancha, quitagrasa, desengrasante, lavavajilla, abrillantador, sal lavavajilla, pastilla lavavajilla, gel lavavajilla, crema vitrocerámica, fairy, mistol, ajax, cillit, kh7, desatascador, ambientador, friegasuelo, fregasuelo, limpiacristal, toallita cristal, toallita limpiadora, estropajo, esponja, bayeta, trapo, paño, fregona, mopa, escoba, escobillón, recogedor, cepillo, cubo, guante, papel cocina, rollo cocina, servilleta, bolsa basura, basura, insecticida, laca insecticida, raticida, antihumedad, antipolilla, vinagre limpieza, jabón lagarto, jabón ropa, jabón lavadora`,
  },
  {
    id: 'health',
    label: 'Farmacia',
    words: `farmacia, parafarmacia, medicina, medicamento, pastilla, tirita, venda, gasa, esparadrapo, alcohol, agua oxigenada, betadine, paracetamol, ibuprofeno, aspirina, strepsil, suanil, jarabe, termómetro, vitamina, proteína, magnesio, colágeno, suero, pomada, antihistamínico, omeprazol`,
  },
  {
    id: 'pets',
    label: 'Mascotas',
    words: `mascota, pienso, arena gato, comida gato, comida perro, comida mascota, lata gato, lata perro, snack perro, snack gato, chuche perro, chuche gato, golosina perro, whiskas, friskies, pedigree, antiparasitario, alpiste`,
  },
  {
    id: 'home',
    label: 'Casa y otros artículos',
    words: `bombilla, pila, vela, cerilla, mechero, enchufe, regleta, papel, papel aluminio, papel horno, papel film, papel albal, film, albal, bolsa, bolsa congelar, táper, tupper, plato, vaso, cubierto, cuchillo, sartén, olla, molde, percha, traba, pinza, pegamento, pegamento ratón, cinta adhesiva, celo, blu tack, post it, folio, cuaderno, libreta, bolígrafo, lápiz, rotulador, goma, destornillador, tornillo, clavo, listón, silla, toalla, sábana, pegatina, llavero, pulsera, joyero, peluche, postal, calcetín, zapato, pantalón, camiseta, bañador, funda, juguete, media, cartulina, plastilina, tabaco, coche, aceite coche, ambientador coche, revista, periódico`,
  },
] as const

export type ProductCategoryId = (typeof SECTIONS)[number]['id'] | 'other'
export type ProductCategory = { id: ProductCategoryId; label: string; order: number }

const CATEGORIES: ProductCategory[] = SECTIONS.map(({ id, label }, order) => ({ id, label, order }))
const OTHER: ProductCategory = { id: 'other', label: 'Otros', order: SECTIONS.length }

const LINK_WORDS = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'o', 'para', 'pa', 'por', 'sin', 'tipo', 'y'])
/** Words that decide wherever they are: "guisantes congelados". */
const DECISIVE_WORDS = new Set(['congelado', 'congelada', 'ultracongelado', 'ultracongelada'])
/** Containers and cuts, which say little: what follows decides ("lata de cerveza", "filete de merluza"). */
const VAGUE_WORDS = new Set(['bolsa', 'capsula', 'crema', 'filete', 'gel', 'lata', 'lomo', 'pastilla'])
const MAX_PHRASE_WORDS = 3
/** Shorter words are too alike to guess at a typo ("pera", "pesa"). */
const MIN_TYPO_LENGTH = 6

/** The words that matter in a name, normalised. */
export function wordsOf(text: string) {
  return normalizeText(text).split(/[^a-z0-9&]+/).filter((word) => word && !LINK_WORDS.has(word))
}

const PHRASES = new Map<string, ProductCategory>()
SECTIONS.forEach(({ words }, index) => {
  for (const entry of words.split(',')) PHRASES.set(wordsOf(entry).join(' '), CATEGORIES[index])
})
const SINGLE_WORDS = [...PHRASES.keys()].filter((phrase) => phrase.length >= MIN_TYPO_LENGTH - 1 && !phrase.includes(' '))

/** The word itself and its possible singulars: "limones" → "limone", "limon". */
function singulars(word: string) {
  const forms = [word]
  if (word.length > 3 && word.endsWith('s')) forms.push(word.slice(0, -1))
  if (word.length > 4 && word.endsWith('es')) forms.push(word.slice(0, -2))
  if (word.length > 4 && word.endsWith('ces')) forms.push(`${word.slice(0, -3)}z`)
  return forms
}

function findPhrase(words: string[]): ProductCategory | undefined {
  let phrases = ['']
  for (const word of words) {
    phrases = phrases.flatMap((start) => singulars(word).map((form) => (start ? `${start} ${form}` : form)))
  }
  for (const phrase of phrases) {
    const category = PHRASES.get(phrase)
    if (category) return category
  }
  return undefined
}

/** Whether two names are the same product but for accents, plurals and words like "de". */
export function isSameName(a: string, b: string) {
  const wordsA = wordsOf(a)
  const wordsB = wordsOf(b)
  return (
    wordsA.length > 0 &&
    wordsA.length === wordsB.length &&
    wordsA.every((word, index) => {
      const forms = singulars(word)
      return singulars(wordsB[index]).some((form) => forms.includes(form))
    })
  )
}

/** Whether one letter added, missing, changed or swapped with the next one tells them apart. */
function isOneTypoAway(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  const restA = a.slice(start)
  const restB = b.slice(start)
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  )
}

function findTypo(word: string): ProductCategory | undefined {
  if (word.length < MIN_TYPO_LENGTH) return undefined
  const forms = singulars(word)
  const match = SINGLE_WORDS.find((known) => known[0] === word[0] && forms.some((form) => form.length >= MIN_TYPO_LENGTH - 1 && isOneTypoAway(form, known)))
  return match ? PHRASES.get(match) : undefined
}

function classify(title: string): ProductCategory {
  const words = wordsOf(title)
  if (words.some((word) => singulars(word).some((form) => DECISIVE_WORDS.has(form)))) return PHRASES.get('congelado') ?? OTHER

  // In Spanish the thing itself comes first ("galletas de chocolate"), so the
  // first words known decide.
  let vague: ProductCategory | undefined
  for (let start = 0; start < words.length; start++) {
    for (let length = Math.min(MAX_PHRASE_WORDS, words.length - start); length > 0; length--) {
      const category = findPhrase(words.slice(start, start + length))
      if (!category) continue
      if (length > 1 || !singulars(words[start]).some((form) => VAGUE_WORDS.has(form))) return category
      vague ??= category
    }
    const category = vague ? undefined : findTypo(words[start])
    if (category) return category
  }
  return vague ?? OTHER
}

/** Groups by section, keeping the order they come in within each one. */
export function sortByCategory<T>(items: T[], productOf: (item: T) => Categorized | null | undefined): T[] {
  return [...items].sort((a, b) => categoryOf(productOf(a)).order - categoryOf(productOf(b)).order)
}

export function countByCategory(products: (Categorized | null | undefined)[]) {
  const counts = new Map<ProductCategoryId, number>()
  for (const product of products) {
    const { id } = categoryOf(product)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

const cache = new Map<string, ProductCategory>()

/** The supermarket section of a product, worked out from its name on the device. */
export function categorizeProduct(title: string | null | undefined): ProductCategory {
  if (!title) return OTHER
  let category = cache.get(title)
  if (!category) {
    category = classify(title)
    cache.set(title, category)
  }
  return category
}

/** Every section, for choosing one by hand. */
export const PRODUCT_CATEGORIES: ProductCategory[] = [...CATEGORIES, OTHER]

type Categorized = { title: string; category?: string | null }

/** The section chosen by hand or, without one, the one worked out from the name. */
export function categoryOf(product: Categorized | null | undefined): ProductCategory {
  return PRODUCT_CATEGORIES.find((category) => category.id === product?.category) ?? categorizeProduct(product?.title)
}
