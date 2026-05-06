import { Product } from '../types/product';

const createFruit = (
  code: string,
  name: string,
  nutriments: Product['nutriments'],
  options: Partial<Product> = {}
): Product => ({
  id: code,
  code,
  product_name: name,
  brands: 'Fresh Produce',
  categories: 'Fruits',
  quantity: '100 g',
  serving_size: '100 g',
  nutriments,
  ...options,
});

const createVegetable = (
  code: string,
  name: string,
  nutriments: Product['nutriments'],
  options: Partial<Product> = {}
): Product => ({
  id: code,
  code,
  product_name: name,
  brands: 'Fresh Produce',
  categories: 'Vegetables',
  quantity: '100 g',
  serving_size: '100 g',
  nutriments,
  ...options,
});

const createMeat = (
  code: string,
  name: string,
  nutriments: Product['nutriments'],
  options: Partial<Product> = {}
): Product => ({
  id: code,
  code,
  product_name: name,
  brands: 'Fresh Meat',
  categories: 'Meat',
  quantity: '100 g',
  serving_size: '100 g',
  nutriments,
  ...options,
});

const createOil = (
  code: string,
  name: string,
  nutriments: Product['nutriments'],
  options: Partial<Product> = {}
): Product => ({
  id: code,
  code,
  product_name: name,
  brands: 'Cooking Oils',
  categories: 'Oils',
  quantity: '100 ml',
  serving_size: '15 ml',
  nutriments,
  ...options,
});

const createDairy = (
  code: string,
  name: string,
  nutriments: Product['nutriments'],
  options: Partial<Product> = {}
): Product => ({
  id: code,
  code,
  product_name: name,
  brands: 'Fresh Dairy',
  categories: 'Dairy Products',
  quantity: '100 g',
  serving_size: '100 g',
  nutriments,
  ...options,
});

export const localFoods: Product[] = [
  createDairy('local-paneer', 'Paneer (Indian Cottage Cheese)', {
    'energy-kcal_100g': 265,
    carbohydrates_100g: 1.2,
    sugars_100g: 1.2,
    fiber_100g: 0,
    proteins_100g: 18.3,
    fat_100g: 20.8,
    'saturated-fat_100g': 13.2,
    salt_100g: 0.4,
  }, { image_url: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-curd', 'Curd (Plain Yogurt)', {
    'energy-kcal_100g': 98,
    carbohydrates_100g: 3.5,
    sugars_100g: 3.5,
    fiber_100g: 0,
    proteins_100g: 11,
    fat_100g: 4.3,
    'saturated-fat_100g': 2.8,
    salt_100g: 0.05,
  }, { image_url: 'https://images.unsplash.com/photo-1571212515416-0730a4d8e556?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-milk-whole', 'Whole Milk', {
    'energy-kcal_100g': 61,
    carbohydrates_100g: 4.8,
    sugars_100g: 5.1,
    fiber_100g: 0,
    proteins_100g: 3.2,
    fat_100g: 3.3,
    'saturated-fat_100g': 1.9,
    salt_100g: 0.04,
  }, { 
    image_url: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=800&q=80',
    quantity: '100 ml',
    serving_size: '250 ml'
  }),

  createDairy('local-milk-skimmed', 'Skimmed Milk', {
    'energy-kcal_100g': 34,
    carbohydrates_100g: 5,
    sugars_100g: 5,
    fiber_100g: 0,
    proteins_100g: 3.4,
    fat_100g: 0.1,
    'saturated-fat_100g': 0.1,
    salt_100g: 0.04,
  }, { 
    image_url: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=800&q=80',
    quantity: '100 ml',
    serving_size: '250 ml'
  }),

  createDairy('local-butter', 'Butter (Unsalted)', {
    'energy-kcal_100g': 717,
    carbohydrates_100g: 0.1,
    sugars_100g: 0.1,
    fiber_100g: 0,
    proteins_100g: 0.9,
    fat_100g: 81.1,
    'saturated-fat_100g': 51.4,
    salt_100g: 0.01,
  }, { image_url: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-ghee', 'Ghee (Clarified Butter)', {
    'energy-kcal_100g': 876,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 99.5,
    'saturated-fat_100g': 61.9,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-cheese-cheddar', 'Cheddar Cheese', {
    'energy-kcal_100g': 403,
    carbohydrates_100g: 1.3,
    sugars_100g: 0.5,
    fiber_100g: 0,
    proteins_100g: 25,
    fat_100g: 33.1,
    'saturated-fat_100g': 21.1,
    salt_100g: 1.7,
  }, { image_url: 'https://images.unsplash.com/photo-1618164436241-4473940d1f5c?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-cheese-mozzarella', 'Mozzarella Cheese', {
    'energy-kcal_100g': 280,
    carbohydrates_100g: 2.2,
    sugars_100g: 1.2,
    fiber_100g: 0,
    proteins_100g: 28,
    fat_100g: 17.1,
    'saturated-fat_100g': 10.9,
    salt_100g: 0.62,
  }, { image_url: 'https://images.unsplash.com/photo-1618164435735-413d3b066c9a?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-cream', 'Heavy Cream', {
    'energy-kcal_100g': 340,
    carbohydrates_100g: 2.8,
    sugars_100g: 2.8,
    fiber_100g: 0,
    proteins_100g: 2.1,
    fat_100g: 36.1,
    'saturated-fat_100g': 22.5,
    salt_100g: 0.03,
  }, { 
    image_url: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80',
    quantity: '100 ml',
    serving_size: '15 ml'
  }),

  createDairy('local-buttermilk', 'Buttermilk (Chaas)', {
    'energy-kcal_100g': 40,
    carbohydrates_100g: 4.8,
    sugars_100g: 4.8,
    fiber_100g: 0,
    proteins_100g: 3.3,
    fat_100g: 0.9,
    'saturated-fat_100g': 0.6,
    salt_100g: 0.11,
  }, { 
    image_url: 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?auto=format&fit=crop&w=800&q=80',
    quantity: '100 ml',
    serving_size: '250 ml'
  }),

  createDairy('local-greek-yogurt', 'Greek Yogurt (Plain)', {
    'energy-kcal_100g': 97,
    carbohydrates_100g: 3.9,
    sugars_100g: 3.6,
    fiber_100g: 0,
    proteins_100g: 10,
    fat_100g: 5,
    'saturated-fat_100g': 3.2,
    salt_100g: 0.04,
  }, { image_url: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-cream-cheese', 'Cream Cheese', {
    'energy-kcal_100g': 342,
    carbohydrates_100g: 4.1,
    sugars_100g: 3.2,
    fiber_100g: 0,
    proteins_100g: 6.2,
    fat_100g: 34.2,
    'saturated-fat_100g': 19.3,
    salt_100g: 0.36,
  }, { image_url: 'https://images.unsplash.com/photo-1589881133595-c7f0b3a2b1fc?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-sour-cream', 'Sour Cream', {
    'energy-kcal_100g': 198,
    carbohydrates_100g: 4.6,
    sugars_100g: 4,
    fiber_100g: 0,
    proteins_100g: 2.4,
    fat_100g: 19.4,
    'saturated-fat_100g': 12.1,
    salt_100g: 0.04,
  }, { image_url: 'https://images.unsplash.com/photo-1621788125508-ce6b23d2d89d?auto=format&fit=crop&w=800&q=80' }),

  createDairy('local-condensed-milk', 'Sweetened Condensed Milk', {
    'energy-kcal_100g': 321,
    carbohydrates_100g: 54.4,
    sugars_100g: 54.4,
    fiber_100g: 0,
    proteins_100g: 7.9,
    fat_100g: 8.7,
    'saturated-fat_100g': 5.5,
    salt_100g: 0.13,
  }, { 
    image_url: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=800&q=80',
    quantity: '100 ml',
    serving_size: '30 ml'
  }),
  // FRUITS
  createFruit('local-apple', 'Apple', {
    'energy-kcal_100g': 52,
    carbohydrates_100g: 13.8,
    sugars_100g: 10.4,
    fiber_100g: 2.4,
    proteins_100g: 0.3,
    fat_100g: 0.2,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-banana', 'Banana', {
    'energy-kcal_100g': 96,
    carbohydrates_100g: 22.8,
    sugars_100g: 12.2,
    fiber_100g: 2.6,
    proteins_100g: 1.3,
    fat_100g: 0.3,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-orange', 'Orange', {
    'energy-kcal_100g': 47,
    carbohydrates_100g: 11.8,
    sugars_100g: 9.4,
    fiber_100g: 2.4,
    proteins_100g: 0.9,
    fat_100g: 0.1,
    salt_100g: 0,
    'vitamin-c_100g': 53.2,
  }, { image_url: 'https://images.unsplash.com/photo-1580052614034-c55d20bfee3b?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-strawberry', 'Strawberry', {
    'energy-kcal_100g': 33,
    carbohydrates_100g: 7.7,
    sugars_100g: 4.9,
    fiber_100g: 2,
    proteins_100g: 0.7,
    fat_100g: 0.3,
    salt_100g: 0,
    'vitamin-c_100g': 58.8,
  }, { image_url: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-blueberry', 'Blueberry', {
    'energy-kcal_100g': 57,
    carbohydrates_100g: 14.5,
    sugars_100g: 9.9,
    fiber_100g: 2.4,
    proteins_100g: 0.7,
    fat_100g: 0.3,
    salt_100g: 0,
    'vitamin-c_100g': 9.7,
  }, { image_url: 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-raspberry', 'Raspberry', {
    'energy-kcal_100g': 52,
    carbohydrates_100g: 11.9,
    sugars_100g: 4.4,
    fiber_100g: 6.5,
    proteins_100g: 1.2,
    fat_100g: 0.7,
    salt_100g: 0,
    'vitamin-c_100g': 26.2,
  }, { image_url: 'https://images.unsplash.com/photo-1577069861033-55d04cec4ef5?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-mango', 'Mango', {
    'energy-kcal_100g': 60,
    carbohydrates_100g: 15,
    sugars_100g: 13.7,
    fiber_100g: 1.6,
    proteins_100g: 0.8,
    fat_100g: 0.4,
    salt_100g: 0,
    'vitamin-c_100g': 36.4,
  }, { image_url: 'https://images.unsplash.com/photo-1605711285791-0219e80e43a3?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-pineapple', 'Pineapple', {
    'energy-kcal_100g': 50,
    carbohydrates_100g: 13.1,
    sugars_100g: 9.9,
    fiber_100g: 1.4,
    proteins_100g: 0.5,
    fat_100g: 0.1,
    salt_100g: 0,
    'vitamin-c_100g': 47.8,
  }, { image_url: 'https://images.unsplash.com/photo-1589820296156-2454bb8a6ad1?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-watermelon', 'Watermelon', {
    'energy-kcal_100g': 30,
    carbohydrates_100g: 7.6,
    sugars_100g: 6.2,
    fiber_100g: 0.4,
    proteins_100g: 0.6,
    fat_100g: 0.2,
    salt_100g: 0,
    'vitamin-c_100g': 8.1,
  }, { image_url: 'https://images.unsplash.com/photo-1587049352846-4a222e784329?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-grapes', 'Red Grapes', {
    'energy-kcal_100g': 69,
    carbohydrates_100g: 18.1,
    sugars_100g: 15.5,
    fiber_100g: 0.9,
    proteins_100g: 0.7,
    fat_100g: 0.2,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1601275802394-c8044ae305ff?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-kiwi', 'Kiwi', {
    'energy-kcal_100g': 61,
    carbohydrates_100g: 14.7,
    sugars_100g: 8.9,
    fiber_100g: 3,
    proteins_100g: 1.1,
    fat_100g: 0.5,
    salt_100g: 0,
    'vitamin-c_100g': 92.7,
  }, { image_url: 'https://images.unsplash.com/photo-1585059895524-72359e06133a?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-pear', 'Pear', {
    'energy-kcal_100g': 57,
    carbohydrates_100g: 15.2,
    sugars_100g: 9.8,
    fiber_100g: 3.1,
    proteins_100g: 0.4,
    fat_100g: 0.1,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1568570780784-26a5d0b9f00d?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-peach', 'Peach', {
    'energy-kcal_100g': 39,
    carbohydrates_100g: 9.5,
    sugars_100g: 8.1,
    fiber_100g: 1.5,
    proteins_100g: 0.9,
    fat_100g: 0.3,
    salt_100g: 0,
  }, { image_url: 'https://cdn.britannica.com/68/124168-050-33A2B851/Fruit-peach-tree.jpg' }),
  
  createFruit('local-cherry', 'Cherry', {
    'energy-kcal_100g': 63,
    carbohydrates_100g: 16,
    sugars_100g: 12.8,
    fiber_100g: 2.1,
    proteins_100g: 1.1,
    fat_100g: 0.2,
    salt_100g: 0,
  }, { image_url: 'https://cdn.britannica.com/60/174560-050-5A33606F/cherries-Cluster.jpg' }),
  
  createFruit('local-papaya', 'Papaya', {
    'energy-kcal_100g': 43,
    carbohydrates_100g: 10.8,
    sugars_100g: 7.8,
    fiber_100g: 1.7,
    proteins_100g: 0.5,
    fat_100g: 0.3,
    salt_100g: 0,
    'vitamin-c_100g': 60.9,
  }, { image_url: 'https://images.unsplash.com/photo-1617112848923-cc2234396a8d?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-avocado', 'Avocado', {
    'energy-kcal_100g': 160,
    carbohydrates_100g: 8.5,
    sugars_100g: 0.7,
    fiber_100g: 6.7,
    proteins_100g: 2,
    fat_100g: 14.7,
    'saturated-fat_100g': 2.1,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&w=800&q=80' }),
  
  createFruit('local-pomegranate', 'Pomegranate', {
    'energy-kcal_100g': 83,
    carbohydrates_100g: 18.7,
    sugars_100g: 13.7,
    fiber_100g: 4,
    proteins_100g: 1.7,
    fat_100g: 1.2,
    salt_100g: 0,
    'vitamin-c_100g': 10.2,
  }, { image_url: 'https://cdn.britannica.com/56/118656-050-D9C68EDE/Pomegranate.jpg' }),
  
  createFruit('local-guava', 'Guava', {
    'energy-kcal_100g': 68,
    carbohydrates_100g: 14.3,
    sugars_100g: 8.9,
    fiber_100g: 5.4,
    proteins_100g: 2.6,
    fat_100g: 1,
    salt_100g: 0,
    'vitamin-c_100g': 228.3,
  }, { image_url: 'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?auto=format&fit=crop&w=800&q=80' }),

  // VEGETABLES
  createVegetable('local-broccoli', 'Broccoli', {
    'energy-kcal_100g': 34,
    carbohydrates_100g: 6.6,
    sugars_100g: 1.7,
    fiber_100g: 2.6,
    proteins_100g: 2.8,
    fat_100g: 0.4,
    salt_100g: 0.03,
    'vitamin-c_100g': 89.2,
  }, { image_url: 'https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-spinach', 'Spinach', {
    'energy-kcal_100g': 23,
    carbohydrates_100g: 3.6,
    sugars_100g: 0.4,
    fiber_100g: 2.2,
    proteins_100g: 2.9,
    fat_100g: 0.4,
    salt_100g: 0.07,
    'vitamin-c_100g': 28.1,
  }, { image_url: 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-carrot', 'Carrot', {
    'energy-kcal_100g': 41,
    carbohydrates_100g: 9.6,
    sugars_100g: 4.7,
    fiber_100g: 2.8,
    proteins_100g: 0.9,
    fat_100g: 0.2,
    salt_100g: 0.07,
  }, { image_url: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-tomato', 'Tomato', {
    'energy-kcal_100g': 18,
    carbohydrates_100g: 3.9,
    sugars_100g: 2.6,
    fiber_100g: 1.2,
    proteins_100g: 0.9,
    fat_100g: 0.2,
    salt_100g: 0.005,
    'vitamin-c_100g': 13.7,
  }, { image_url: 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-bell-pepper', 'Bell Pepper (Red)', {
    'energy-kcal_100g': 31,
    carbohydrates_100g: 6,
    sugars_100g: 4.2,
    fiber_100g: 2.1,
    proteins_100g: 1,
    fat_100g: 0.3,
    salt_100g: 0.004,
    'vitamin-c_100g': 127.7,
  }, { image_url: 'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-cucumber', 'Cucumber', {
    'energy-kcal_100g': 15,
    carbohydrates_100g: 3.6,
    sugars_100g: 1.7,
    fiber_100g: 0.5,
    proteins_100g: 0.7,
    fat_100g: 0.1,
    salt_100g: 0.002,
  }, { image_url: 'https://images.unsplash.com/photo-1604977042946-1eecc30f269e?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-cauliflower', 'Cauliflower', {
    'energy-kcal_100g': 25,
    carbohydrates_100g: 5,
    sugars_100g: 1.9,
    fiber_100g: 2,
    proteins_100g: 1.9,
    fat_100g: 0.3,
    salt_100g: 0.03,
    'vitamin-c_100g': 48.2,
  }, { image_url: 'https://images.unsplash.com/photo-1568584711271-88f85f5f688f?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-lettuce', 'Lettuce', {
    'energy-kcal_100g': 15,
    carbohydrates_100g: 2.9,
    sugars_100g: 0.8,
    fiber_100g: 1.3,
    proteins_100g: 1.4,
    fat_100g: 0.2,
    salt_100g: 0.028,
  }, { image_url: 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-onion', 'Onion', {
    'energy-kcal_100g': 40,
    carbohydrates_100g: 9.3,
    sugars_100g: 4.2,
    fiber_100g: 1.7,
    proteins_100g: 1.1,
    fat_100g: 0.1,
    salt_100g: 0.004,
  }, { image_url: 'https://images.unsplash.com/photo-1508747703725-719777637510?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-potato', 'Potato', {
    'energy-kcal_100g': 77,
    carbohydrates_100g: 17.5,
    sugars_100g: 0.8,
    fiber_100g: 2.1,
    proteins_100g: 2,
    fat_100g: 0.1,
    salt_100g: 0.006,
  }, { image_url: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80' }),

  createVegetable('local-eggplant', 'Eggplant (Brinjal)', {
    'energy-kcal_100g': 25,
    carbohydrates_100g: 5.9,
    sugars_100g: 3.5,
    fiber_100g: 3,
    proteins_100g: 1,
    fat_100g: 0.2,
    salt_100g: 0.003,
  }, { image_url: 'https://images.unsplash.com/photo-1607305387299-a3d9611cd469?auto=format&fit=crop&w=800&q=80' }),

  // MEATS
  createMeat('local-chicken-breast', 'Chicken Breast (Raw)', {
    'energy-kcal_100g': 165,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 31,
    fat_100g: 3.6,
    'saturated-fat_100g': 1,
    salt_100g: 0.07,
  }, { image_url: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-beef-ground', 'Ground Beef (85% lean)', {
    'energy-kcal_100g': 215,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 25,
    fat_100g: 15,
    'saturated-fat_100g': 6,
    salt_100g: 0.075,
  }, { image_url: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-pork-chop', 'Pork Chop (Raw)', {
    'energy-kcal_100g': 143,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 25.7,
    fat_100g: 3.9,
    'saturated-fat_100g': 1.3,
    salt_100g: 0.06,
  }, { image_url: 'https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-salmon', 'Salmon (Raw)', {
    'energy-kcal_100g': 208,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 20,
    fat_100g: 13,
    'saturated-fat_100g': 3.1,
    salt_100g: 0.06,
  }, { image_url: 'https://images.unsplash.com/photo-1574781330855-d0db8cc6a79c?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-turkey-breast', 'Turkey Breast (Raw)', {
    'energy-kcal_100g': 135,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 30,
    fat_100g: 1.7,
    'saturated-fat_100g': 0.5,
    salt_100g: 0.07,
  }, { image_url: 'https://images.unsplash.com/photo-1626200419199-391ae4be7a41?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-shrimp', 'Shrimp (Raw)', {
    'energy-kcal_100g': 85,
    carbohydrates_100g: 0.2,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 20,
    fat_100g: 0.5,
    'saturated-fat_100g': 0.1,
    salt_100g: 0.56,
  }, { image_url: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-lamb-chop', 'Lamb Chop (Raw)', {
    'energy-kcal_100g': 206,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 25,
    fat_100g: 11.5,
    'saturated-fat_100g': 5,
    salt_100g: 0.08,
  }, { image_url: 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&w=800&q=80' }),

  createMeat('local-tuna', 'Tuna (Raw)', {
    'energy-kcal_100g': 144,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 23.3,
    fat_100g: 4.9,
    'saturated-fat_100g': 1.3,
    salt_100g: 0.04,
  }, { image_url: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?auto=format&fit=crop&w=800&q=80' }),

  // OILS
  createOil('local-olive-oil', 'Olive Oil (Extra Virgin)', {
    'energy-kcal_100g': 884,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 13.8,
    salt_100g: 0.002,
  }, { image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80' }),

  createOil('local-coconut-oil', 'Coconut Oil', {
    'energy-kcal_100g': 862,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 82.5,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1598581443693-33d04bec0cdd?auto=format&fit=crop&w=800&q=80' }),

  createOil('local-canola-oil', 'Canola Oil', {
    'energy-kcal_100g': 884,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 7.4,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80' }),

  createOil('local-avocado-oil', 'Avocado Oil', {
    'energy-kcal_100g': 884,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 11.6,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1608797178974-15b35a74816d?auto=format&fit=crop&w=800&q=80' }),

  createOil('local-sesame-oil', 'Sesame Oil', {
    'energy-kcal_100g': 884,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 14.2,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1608797178974-15b35a74816d?auto=format&fit=crop&w=800&q=80' }),

  createOil('local-sunflower-oil', 'Sunflower Oil', {
    'energy-kcal_100g': 884,
    carbohydrates_100g: 0,
    sugars_100g: 0,
    fiber_100g: 0,
    proteins_100g: 0,
    fat_100g: 100,
    'saturated-fat_100g': 10.3,
    salt_100g: 0,
  }, { image_url: 'https://images.unsplash.com/photo-1608797178974-15b35a74816d?auto=format&fit=crop&w=800&q=80' }),
];

export default localFoods;