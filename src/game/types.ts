export type Diet = 'omnivore' | 'vegetarian' | 'vegan'

export type Allergen =
  | 'gluten'
  | 'dairy'
  | 'eggs'
  | 'nuts'
  | 'soy'
  | 'sesame'
  | 'shellfish'
  | 'fish'

export type IngredientTag =
  | 'meat'
  | 'fish'
  | 'shellfish'
  | 'dairy'
  | 'eggs'
  | 'gluten'
  | 'nuts'
  | 'soy'
  | 'sesame'
  | 'vegan'
  | 'vegetarian'
  | 'spicy'

export type IngredientId =
  | 'bun'
  | 'lettuce'
  | 'tomato'
  | 'onion'
  | 'pickles'
  | 'cheese'
  | 'egg'
  | 'mayo'
  | 'ketchup'
  | 'mustard'
  | 'soySauce'
  | 'tofu'
  | 'mushroom'
  | 'rice'
  | 'noodles'
  | 'shrimp'
  | 'salmon'
  | 'chicken'
  | 'beef'
  | 'peanut'
  | 'sesameSeeds'
  | 'chili'
  | 'garlic'

export type RecipeId = 'veggieWrap' | 'cheeseburger' | 'tofuBowl' | 'stirFryNoodles' | 'salmonRice'

export type Dislike = IngredientId

export type Ingredient = {
  id: IngredientId
  name: string
  color: number
  tags: IngredientTag[]
  allergens: Allergen[]
}

export type Recipe = {
  id: RecipeId
  name: string
  required: IngredientId[]
  optional: IngredientId[]
  baseScore: number
}

export type CustomerProfile = {
  diet: Diet
  avoidAllergens: Allergen[]
  dislikes: Dislike[]
}

export type Order = {
  id: string
  createdAtMs: number
  expiresAtMs: number
  recipe: Recipe
  customer: CustomerProfile
}

export type ValidationResult =
  | { ok: true; score: number; bonuses: string[] }
  | { ok: false; reason: string; violations: string[] }

