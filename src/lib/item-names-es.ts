/**
 * Nombres en español de los objetos más comunes, por nombre interno (inglés) de la partida.
 * Lista PARCIAL: para cubrirlo todo hay que volcar `Strings/Objects.es-ES` del juego.
 * Lo que no esté aquí se busca y se muestra por su nombre en inglés.
 */
export const ITEM_NAMES_ES: Readonly<Record<string, string>> = {
  // Recursos
  'Wood': 'Madera', 'Hardwood': 'Madera noble', 'Driftwood': 'Madera flotante', 'Stone': 'Piedra',
  'Fiber': 'Fibra', 'Clay': 'Arcilla', 'Coal': 'Carbón', 'Sap': 'Savia', 'Mixed Seeds': 'Semillas variadas',
  'Copper Ore': 'Mena de cobre', 'Iron Ore': 'Mena de hierro', 'Gold Ore': 'Mena de oro', 'Iridium Ore': 'Mena de iridio',
  'Copper Bar': 'Lingote de cobre', 'Iron Bar': 'Lingote de hierro', 'Gold Bar': 'Lingote de oro', 'Iridium Bar': 'Lingote de iridio',
  'Quartz': 'Cuarzo', 'Refined Quartz': 'Cuarzo refinado', 'Fire Quartz': 'Cuarzo de fuego', 'Frozen Tear': 'Lágrima helada',
  'Earth Crystal': 'Cristal de tierra', 'Battery Pack': 'Batería', 'Bone Fragment': 'Fragmento de hueso',
  'Oak Resin': 'Resina de roble', 'Maple Syrup': 'Sirope de arce', 'Pine Tar': 'Alquitrán de pino',
  'Acorn': 'Bellota', 'Maple Seed': 'Semilla de arce', 'Pine Cone': 'Piña', 'Golden Walnut': 'Nuez dorada',
  'Slime': 'Limo', 'Bat Wing': 'Ala de murciélago', 'Solar Essence': 'Esencia solar', 'Void Essence': 'Esencia del vacío',
  'Bug Meat': 'Carne de insecto', 'Bait': 'Cebo', 'Trash': 'Basura', 'Seaweed': 'Alga marina', 'Green Algae': 'Alga verde',
  // Gemas
  'Diamond': 'Diamante', 'Emerald': 'Esmeralda', 'Ruby': 'Rubí', 'Amethyst': 'Amatista', 'Topaz': 'Topacio',
  'Jade': 'Jade', 'Aquamarine': 'Aguamarina', 'Prismatic Shard': 'Fragmento prismático',
  // Cultivos
  'Parsnip': 'Chirivía', 'Potato': 'Patata', 'Cauliflower': 'Coliflor', 'Kale': 'Col rizada', 'Garlic': 'Ajo',
  'Strawberry': 'Fresa', 'Melon': 'Melón', 'Tomato': 'Tomate', 'Blueberry': 'Arándano', 'Hot Pepper': 'Guindilla',
  'Corn': 'Maíz', 'Wheat': 'Trigo', 'Hops': 'Lúpulo', 'Starfruit': 'Carambola', 'Pumpkin': 'Calabaza',
  'Eggplant': 'Berenjena', 'Cranberries': 'Arándanos rojos', 'Grape': 'Uva', 'Ancient Fruit': 'Fruta ancestral',
  'Coffee Bean': 'Grano de café', 'Banana': 'Plátano', 'Mango': 'Mango', 'Pineapple': 'Piña tropical', 'Ginger': 'Jengibre',
  // Recolección
  'Leek': 'Puerro', 'Dandelion': 'Diente de león', 'Daffodil': 'Narciso', 'Spring Onion': 'Cebolleta',
  'Blackberry': 'Mora', 'Hazelnut': 'Avellana', 'Chanterelle': 'Rebozuelo', 'Common Mushroom': 'Champiñón común',
  'Morel': 'Colmenilla', 'Red Mushroom': 'Seta roja', 'Purple Mushroom': 'Seta morada', 'Holly': 'Acebo',
  'Crystal Fruit': 'Fruta de cristal', 'Coconut': 'Coco', 'Cactus Fruit': 'Fruta de cactus', 'Truffle': 'Trufa',
  'Coral': 'Coral', 'Sea Urchin': 'Erizo de mar', 'Clam': 'Almeja', 'Mussel': 'Mejillón', 'Oyster': 'Ostra',
  'Cockle': 'Berberecho', 'Rainbow Shell': 'Concha arcoíris',
  // Productos artesanos y animales
  'Egg': 'Huevo', 'Large Egg': 'Huevo grande', 'Milk': 'Leche', 'Large Milk': 'Leche grande', 'Wool': 'Lana',
  'Cheese': 'Queso', 'Mayonnaise': 'Mayonesa', 'Truffle Oil': 'Aceite de trufa', 'Honey': 'Miel', 'Wine': 'Vino',
  'Beer': 'Cerveza', 'Pale Ale': 'Cerveza pálida', 'Coffee': 'Café', 'Jelly': 'Mermelada', 'Pickles': 'Encurtidos',
  'Juice': 'Zumo', 'Cloth': 'Tela',
  // Peces
  'Sardine': 'Sardina', 'Anchovy': 'Anchoa', 'Tuna': 'Atún', 'Salmon': 'Salmón', 'Carp': 'Carpa',
  'Catfish': 'Siluro', 'Pike': 'Lucio', 'Sunfish': 'Pez sol', 'Eel': 'Anguila', 'Octopus': 'Pulpo', 'Squid': 'Calamar',
  // Objetos colocables
  'Torch': 'Antorcha', 'Chest': 'Cofre', 'Scarecrow': 'Espantapájaros', 'Keg': 'Barril',
  'Sprinkler': 'Aspersor', 'Quality Sprinkler': 'Aspersor de calidad', 'Iridium Sprinkler': 'Aspersor de iridio',
  'Wood Fence': 'Valla de madera', 'Stone Fence': 'Valla de piedra', 'Gate': 'Puerta', 'Wood Floor': 'Suelo de madera',
  'Wood Path': 'Camino de madera', 'Wood Sign': 'Cartel de madera', 'Stone Sign': 'Cartel de piedra',
};

/** Minúsculas y sin tildes, para comparar «madera» con «Madera» o «arandano» con «Arándano». */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
