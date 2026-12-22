export type SourceType = 'website' | 'youtube' | 'tiktok' | 'photo';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Visibility = 'private' | 'friends' | 'public';

export type Ingredient = { name: string; amount: number | null; unit: string | null; note: string | null };
export type Instruction = { step: number; text: string };

export type Nutrition = { calories: number | null; protein: number | null; fat: number | null; carbohydrates: number | null };

export type ExtractedRecipe = {
  title: string;
  description: string | null;
  servings: number;
  prep_time: number | null;
  cook_time: number | null;
  total_time: number | null;
  difficulty: Difficulty | null;
  ingredients: Ingredient[];
  instructions: Instruction[];
  tags: string[];
};

export type ImportedRecipe = ExtractedRecipe & {
  nutrition: Nutrition | null;
  source_url: string | null;
  source_title: string | null;
  source_type: SourceType;
  image_url: string | null;
};
