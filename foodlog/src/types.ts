export type NutrientKey = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sugar' | 'saturatedFat' |
  'sodium' | 'potassium' | 'calcium' | 'iron' | 'magnesium' | 'zinc' | 'phosphorus' | 'selenium' |
  'vitaminA' | 'vitaminC' | 'vitaminD' | 'vitaminE' | 'vitaminK' | 'b1' | 'b2' | 'b3' | 'b6' | 'b12' | 'folate'
export type Nutrients = Partial<Record<NutrientKey, number>>
export type FoodUnit = 'g' | 'ml' | 'serving'
export type PortionUnit = FoodUnit | 'oz'
export type Meal = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks'
export type FoodSource = 'manual' | 'usda' | 'openfoodfacts' | 'recipe'
export type Portion = { quantity: number; unit: PortionUnit }
export type Food = {
  id: string; name: string; brand: string; barcode?: string;
  basis: number; unit: FoodUnit; servingLabel: string; servingAmount?: number;
  nutrients: Nutrients; source: FoodSource; sourceUrl?: string; sourceNote?: string;
  favorite: boolean; updatedAt: number; lastPortion?: Portion;
  ingredients?: { food: FoodSnapshot; portion: Portion }[]
}
export type FoodSnapshot = Omit<Food, 'ingredients' | 'lastPortion'>
export type DiaryEntry = {
  id: string; date: string; meal: Meal; foodId: string; food: FoodSnapshot;
  portion: Portion; nutrients: Nutrients; updatedAt: number
}
export type DayRecord = { date: string; complete: boolean; waterMl: number; updatedAt: number }
export type Settings = { id: 'solo'; targets: Nutrients; updatedAt: number }
export type FoodBackup = {
  app: 'foodlog'; version: 1; exportedAt: number;
  foods: Food[]; entries: DiaryEntry[]; days: DayRecord[]; settings: Settings[]
}
