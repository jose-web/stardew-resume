// Lectores de @xnb-js para las clases de datos de Stardew Valley 1.6 que la librería no conoce
// (StardewValley.GameData.*). Un objeto «reflectivo» se guarda campo a campo, en el orden en que
// la clase los declara: los tipos valor (int, bool) tal cual y los de referencia (string, listas,
// diccionarios) con el índice de su lector delante (0 = null).
import { BaseReader } from '@xnb-js/readers';
import * as Readers from '@xnb-js/readers';

/** Campo de tipo referencia: índice del lector (7 bits) y su valor, o null. */
function ref(buffer, resolver) {
  const index = buffer.read7BitNumber();
  return index === 0 ? null : resolver.readers[index - 1].read(buffer, resolver);
}
const int = buffer => buffer.readInt32();
const bool = buffer => Boolean(buffer.readInt());

/** Crea un lector para una clase a partir de la lista de sus campos ([nombre, lector]). */
function reflective(typeName, fields) {
  return class extends BaseReader {
    static isTypeOf(type) { return type === typeName; }
    static type() { return typeName.split('.').pop(); }
    isValueType() { return false; }
    read(buffer, resolver) {
      const out = {};
      for (const [name, read] of fields) {
        try {
          out[name] = read(buffer, resolver);
        } catch (error) {
          // Si el orden de campos no cuadra con el del juego, dice dónde se ha descolocado.
          error.message += ` ← ${typeName.split('.').pop()}.${name} (${JSON.stringify(out).slice(-300)})`;
          throw error;
        }
      }
      return out;
    }
  };
}

export const ShirtDataReader = reflective('StardewValley.GameData.Shirts.ShirtData', [
  ['Name', ref], ['DisplayName', ref], ['Description', ref], ['Price', int], ['Texture', ref], ['SpriteIndex', int],
  ['DefaultColor', ref], ['CanBeDyed', bool], ['IsPrismatic', bool], ['HasSleeves', bool],
  ['CanChooseDuringCharacterCustomization', bool], ['CustomFields', ref],
]);

export const PantsDataReader = reflective('StardewValley.GameData.Pants.PantsData', [
  ['Name', ref], ['DisplayName', ref], ['Description', ref], ['Price', int], ['Texture', ref], ['SpriteIndex', int],
  ['DefaultColor', ref], ['CanBeDyed', bool], ['IsPrismatic', bool], ['CanChooseDuringCharacterCustomization', bool],
  ['CustomFields', ref],
]);

export const BigCraftableDataReader = reflective('StardewValley.GameData.BigCraftables.BigCraftableData', [
  ['Name', ref], ['DisplayName', ref], ['Description', ref], ['Price', int], ['Fragility', int],
  ['CanBePlacedOutdoors', bool], ['CanBePlacedIndoors', bool], ['IsLamp', bool], ['Texture', ref], ['SpriteIndex', int],
  ['ContextTags', ref], ['CustomFields', ref],
]);

/** Enumerados (EnumReader`1[...]): un int32. No hace falta saber de qué enum es. */
export class EnumReader extends BaseReader {
  static isTypeOf(type) { return type === 'Microsoft.Xna.Framework.Content.EnumReader'; }
  static hasSubType() { return false; }
  static type() { return 'Enum'; }
  read(buffer) { return buffer.readInt32(); }
}

const float = buffer => buffer.readSingle();
const double = buffer => buffer.readDouble();
/** Nullable<int>: un byte «tiene valor» y, si lo tiene, el int. */
const nullableInt = buffer => (buffer.readInt() ? buffer.readInt32() : null);

// 18 floats. Lo que importa es cuántos son (con 17 o 19 Data/Objects se descoloca); los nombres son
// orientativos, aquí no se usan.
export const BuffAttributesDataReader = reflective('StardewValley.GameData.Buffs.BuffAttributesData', [
  'CombatLevel', 'FarmingLevel', 'FishingLevel', 'MiningLevel', 'LuckLevel', 'ForagingLevel', 'MaxStamina', 'MagneticRadius', 'Speed',
  'Defense', 'Attack', 'AttackMultiplier', 'Immunity', 'KnockbackMultiplier', 'WeaponSpeedMultiplier',
  'CriticalChanceMultiplier', 'CriticalPowerMultiplier', 'WeaponPrecisionMultiplier',
].map(name => [name, float]));

export const ObjectBuffDataReader = reflective('StardewValley.GameData.Objects.ObjectBuffData', [
  ['Id', ref], ['BuffId', ref], ['IconTexture', ref], ['IconSpriteIndex', int], ['Duration', int], ['IsDebuff', bool],
  ['GlowColor', ref], ['CustomAttributes', ref], ['CustomFields', ref],
]);

export const QuantityModifierReader = reflective('StardewValley.GameData.QuantityModifier', [
  ['Id', ref], ['Condition', ref], ['Modification', int], ['Amount', float], ['RandomAmount', ref],
]);

/** GenericSpawnItemData → …WithCondition → ObjectGeodeDropData: primero los campos de las clases base. */
const SPAWN_ITEM_FIELDS = [
  ['Id', ref], ['ItemId', ref], ['RandomItemId', ref], ['MaxItems', nullableInt], ['MinStack', int], ['MaxStack', int],
  ['Quality', int], ['ObjectInternalName', ref], ['ObjectDisplayName', ref], ['ObjectColor', ref], ['ToolUpgradeLevel', int],
  ['IsRecipe', bool], ['StackModifiers', ref], ['StackModifierMode', int], ['QualityModifiers', ref],
  ['QualityModifierMode', int], ['ModData', ref], ['PerItemCondition', ref],
];
// Las clases base también aparecen en la lista de lectores del fichero, así que tienen que existir.
export const GenericSpawnItemDataReader = reflective('StardewValley.GameData.GenericSpawnItemData', SPAWN_ITEM_FIELDS);
export const GenericSpawnItemDataWithConditionReader = reflective('StardewValley.GameData.GenericSpawnItemDataWithCondition', [
  ...SPAWN_ITEM_FIELDS, ['Condition', ref],
]);
export const ObjectGeodeDropDataReader = reflective('StardewValley.GameData.Objects.ObjectGeodeDropData', [
  ...SPAWN_ITEM_FIELDS, ['Condition', ref], ['Chance', double], ['SetFlagOnPickup', ref], ['Precedence', int],
]);

export const ObjectDataReader = reflective('StardewValley.GameData.Objects.ObjectData', [
  ['Name', ref], ['DisplayName', ref], ['Description', ref], ['Type', ref], ['Category', int], ['Price', int],
  ['Texture', ref], ['SpriteIndex', int], ['ColorOverlayFromNextIndex', bool], ['Edibility', int], ['IsDrink', bool],
  ['Buffs', ref], ['GeodeDropsDefaultItems', bool], ['GeodeDrops', ref], ['ArtifactSpotChances', ref],
  ['CanBeGivenAsGift', bool], ['CanBeTrashed', bool], ['ExcludeFromFishingCollection', bool],
  ['ExcludeFromShippingCollection', bool], ['ExcludeFromRandomSale', bool], ['ContextTags', ref], ['CustomFields', ref],
]);

const point = buffer => ({ X: buffer.readInt32(), Y: buffer.readInt32() });
/** Point (tipo valor): el fichero lo lista entre sus lectores aunque los campos lo lean en línea. */
export class PointReader extends BaseReader {
  static isTypeOf(type) { return type === 'Microsoft.Xna.Framework.Content.PointReader'; }
  static type() { return 'Point'; }
  isValueType() { return true; }
  read(buffer) { return point(buffer); }
}
const nullableBool = buffer => (buffer.readInt() ? Boolean(buffer.readInt()) : null);

export const GiantCropHarvestItemDataReader = reflective('StardewValley.GameData.GiantCrops.GiantCropHarvestItemData', [
  ...SPAWN_ITEM_FIELDS, ['Condition', ref], ['Chance', float], ['ForShavingEnchantment', nullableBool],
  ['ScaledMinStackWhenShaving', nullableInt], ['ScaledMaxStackWhenShaving', nullableInt],
]);
export const GiantCropDataReader = reflective('StardewValley.GameData.GiantCrops.GiantCropData', [
  ['FromItemId', ref], ['HarvestItems', ref], ['Texture', ref], ['TexturePosition', point], ['TileSize', point],
  ['Health', int], ['Chance', float], ['Condition', ref], ['CustomFields', ref],
]);

/** Lectores de la librería (solo las clases: el módulo exporta también otras cosas) más los nuestros. */
export const allReaders = {
  ...Object.fromEntries(Object.entries(Readers).filter(([, value]) => typeof value?.isTypeOf === 'function')),
  EnumReader, ShirtDataReader, PantsDataReader, BigCraftableDataReader,
  BuffAttributesDataReader, ObjectBuffDataReader, QuantityModifierReader, GenericSpawnItemDataReader,
  GenericSpawnItemDataWithConditionReader, ObjectGeodeDropDataReader, ObjectDataReader,
  GiantCropHarvestItemDataReader, GiantCropDataReader, PointReader,
};
