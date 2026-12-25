const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('./config/db');
const Dish = require('./models/Dish');
const User = require('./models/User');
const Restaurant = require('./models/Restaurant');
const Category = require('./models/Category');
const DeliveryPartner = require('./models/DeliveryPartner');
const Coupon = require('./models/Coupon');
const Order = require('./models/Order');

const SAMPLE_DISHES = [
  {
    name: 'Truffle Saffron Risotto Bowl',
    slug: 'truffle-saffron-risotto-bowl',
    description:
      'Creamy Arborio rice infused with Kashmiri saffron, roasted wild mushrooms, aged parmesan crisp, and black truffle oil.',
    category: 'Signature Bowls',
    price: 389,
    originalPrice: 449,
    rating: 4.9,
    reviewCount: 214,
    prepTime: '20-25 min',
    calories: 520,
    isVeg: true,
    isSpicy: false,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=900&q=80',
    tags: ['Chef Special', 'Truffle', 'Bestseller'],
  },
  {
    name: 'Smoked Harissa Chicken Power Bowl',
    slug: 'smoked-harissa-chicken-power-bowl',
    description:
      'Char-grilled harissa chicken over herb quinoa, roasted sweet potato, pickled red onions, avocado, and tahini drizzle.',
    category: 'Signature Bowls',
    price: 349,
    originalPrice: 399,
    rating: 4.8,
    reviewCount: 189,
    prepTime: '18-22 min',
    calories: 560,
    isVeg: false,
    isSpicy: true,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
    tags: ['High Protein', 'Gluten Free'],
  },
  {
    name: 'Neapolitan Burrata Margherita',
    slug: 'neapolitan-burrata-margherita',
    description:
      '48-hour fermented sourdough crust blistered in a wood-fired oven with San Marzano tomatoes, creamy burrata, and sweet basil.',
    category: 'Wood-Fired Pizza',
    price: 429,
    originalPrice: 489,
    rating: 4.9,
    reviewCount: 312,
    prepTime: '22-28 min',
    calories: 690,
    isVeg: true,
    isSpicy: false,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=80',
    tags: ['Wood-Fired', 'Sourdough', 'Bestseller'],
  },
  {
    name: 'Diavola Hot Honey Pepperoni',
    slug: 'diavola-hot-honey-pepperoni',
    description:
      'Crisp artisanal pepperoni cups, fior di latte mozzarella, Calabrian chili oil, and a finish of wildflower hot honey.',
    category: 'Wood-Fired Pizza',
    price: 479,
    originalPrice: 529,
    rating: 4.8,
    reviewCount: 165,
    prepTime: '22-28 min',
    calories: 780,
    isVeg: false,
    isSpicy: true,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=900&q=80',
    tags: ['Spicy', 'Hot Honey'],
  },
  {
    name: 'Smash Wagyu Brioche Burger',
    slug: 'smash-wagyu-brioche-burger',
    description:
      'Double seared patty with caramelized shallots, aged cheddar, house smoky truffle aioli, and dill pickles on toasted brioche.',
    category: 'Artisan Burgers',
    price: 369,
    originalPrice: 419,
    rating: 4.9,
    reviewCount: 276,
    prepTime: '15-20 min',
    calories: 720,
    isVeg: false,
    isSpicy: false,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
    tags: ['Bestseller', 'Brioche'],
  },
  {
    name: 'Crispy Portobello Halloumi Burger',
    slug: 'crispy-portobello-halloumi-burger',
    description:
      'Golden panko-crusted portobello & grilled halloumi, chipotle slaw, arugula, and roasted garlic mayo on a sesame bun.',
    category: 'Artisan Burgers',
    price: 319,
    originalPrice: 359,
    rating: 4.7,
    reviewCount: 118,
    prepTime: '15-20 min',
    calories: 610,
    isVeg: true,
    isSpicy: true,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80',
    tags: ['Vegetarian', 'Crispy'],
  },
  {
    name: 'Tonkotsu Black Garlic Ramen',
    slug: 'tonkotsu-black-garlic-ramen',
    description:
      '12-hour simmered umami broth, springy handmade noodles, soft-boiled ajitama egg, charred chashu, bamboo shoots, and nori.',
    category: 'Asian Fusion',
    price: 399,
    originalPrice: 449,
    rating: 4.8,
    reviewCount: 203,
    prepTime: '20-25 min',
    calories: 640,
    isVeg: false,
    isSpicy: false,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=80',
    tags: ['Ramen', 'Chef Special'],
  },
  {
    name: 'Crispy Chili Garlic Dan Dan Noodles',
    slug: 'crispy-chili-garlic-dan-dan-noodles',
    description:
      'Wok-tossed wheat noodles in roasted sesame & Sichuan chili oil with crispy tofu crumbles, bok choy, and toasted peanuts.',
    category: 'Asian Fusion',
    price: 299,
    originalPrice: 339,
    rating: 4.7,
    reviewCount: 142,
    prepTime: '15-18 min',
    calories: 540,
    isVeg: true,
    isSpicy: true,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=900&q=80',
    tags: ['Sichuan', 'Vegan'],
  },
  {
    name: 'Mediterranean Avocado Quinoa Salad',
    slug: 'mediterranean-avocado-quinoa-salad',
    description:
      'Baby kale, tri-color quinoa, Hass avocado, heirloom cherry tomatoes, kalamata olives, feta, and lemon-oregano vinaigrette.',
    category: 'Healthy Salads',
    price: 279,
    originalPrice: 319,
    rating: 4.6,
    reviewCount: 95,
    prepTime: '10-15 min',
    calories: 380,
    isVeg: true,
    isSpicy: false,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
    tags: ['Low Cal', 'Fresh'],
  },
  {
    name: 'Charred Caesar & Herb Chicken Salad',
    slug: 'charred-caesar-herb-chicken-salad',
    description:
      'Crisp baby romaine, rosemary-grilled chicken breast, sourdough croutons, shaved Grana Padano, and classic Caesar dressing.',
    category: 'Healthy Salads',
    price: 319,
    originalPrice: 359,
    rating: 4.7,
    reviewCount: 110,
    prepTime: '12-15 min',
    calories: 430,
    isVeg: false,
    isSpicy: false,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?auto=format&fit=crop&w=900&q=80',
    tags: ['High Protein', 'Classic'],
  },
  {
    name: 'Belgian Dark Chocolate Lava Cake',
    slug: 'belgian-dark-chocolate-lava-cake',
    description:
      'Warm 70% Valrhona dark chocolate fondant with a molten ganache center, served with Madagascar vanilla bean creme.',
    category: 'Desserts',
    price: 219,
    originalPrice: 249,
    rating: 4.9,
    reviewCount: 288,
    prepTime: '12-15 min',
    calories: 460,
    isVeg: true,
    isSpicy: false,
    isFeatured: true,
    image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=900&q=80',
    tags: ['Bestseller', 'Warm Dessert'],
  },
  {
    name: 'Classic Espresso Tiramisu Jar',
    slug: 'classic-espresso-tiramisu-jar',
    description:
      'Savoiardi biscuits soaked in single-origin espresso layered with whipped mascarpone cream and Dutch cocoa dust.',
    category: 'Desserts',
    price: 229,
    originalPrice: 259,
    rating: 4.8,
    reviewCount: 174,
    prepTime: '10 min',
    calories: 410,
    isVeg: true,
    isSpicy: false,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=900&q=80',
    tags: ['Coffee', 'Italian'],
  },
  {
    name: 'Yuzu Mint Sparkling Cooler',
    slug: 'yuzu-mint-sparkling-cooler',
    description:
      'Japanese yuzu citrus juice muddled with garden mint, organic agave, and chilled sparkling mineral water.',
    category: 'Beverages',
    price: 149,
    originalPrice: 179,
    rating: 4.7,
    reviewCount: 89,
    prepTime: '5-8 min',
    calories: 95,
    isVeg: true,
    isSpicy: false,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=80',
    tags: ['Refreshing', 'Zero Proof'],
  },
  {
    name: 'Cold-Brew Salted Caramel Latte',
    slug: 'cold-brew-salted-caramel-latte',
    description:
      '18-hour cold-steeped Arabica espresso shaken with oat milk and house sea-salt caramel.',
    category: 'Beverages',
    price: 179,
    originalPrice: 199,
    rating: 4.8,
    reviewCount: 132,
    prepTime: '5-8 min',
    calories: 180,
    isVeg: true,
    isSpicy: false,
    isFeatured: false,
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80',
    tags: ['Craft Coffee', 'Iced'],
  },
];

async function seedDatabase({ closeAfter = false } = {}) {
  const dishCount = await Dish.countDocuments();
  if (dishCount === 0) {
    await Dish.insertMany(SAMPLE_DISHES);
    console.log(`[CHEFNAVI Seed] Inserted ${SAMPLE_DISHES.length} dishes.`);
  }

  if ((await Category.countDocuments()) === 0) {
    await Category.insertMany([
      { name: 'Signature Bowls', slug: 'signature-bowls', icon: '🍲', description: 'Warm chef-curated grain & risotto bowls', sortOrder: 1 },
      { name: 'Wood-Fired Pizza', slug: 'wood-fired-pizza', icon: '🍕', description: '48-hour fermented sourdough pizzas', sortOrder: 2 },
      { name: 'Artisan Burgers', slug: 'artisan-burgers', icon: '🍔', description: 'Brioche smash & gourmet burgers', sortOrder: 3 },
      { name: 'Asian Fusion', slug: 'asian-fusion', icon: '🍜', description: 'Ramen, dan dan noodles & wok bowls', sortOrder: 4 },
      { name: 'Healthy Salads', slug: 'healthy-salads', icon: '🥗', description: 'Fresh greens, quinoa & protein salads', sortOrder: 5 },
      { name: 'Desserts', slug: 'desserts', icon: '🍫', description: 'Warm lava cakes & artisanal tiramisu', sortOrder: 6 },
      { name: 'Beverages', slug: 'beverages', icon: '🥤', description: 'Craft cold brew & sparkling coolers', sortOrder: 7 },
    ]);
    console.log('[CHEFNAVI Seed] Inserted 7 food categories.');
  }

  if ((await Restaurant.countDocuments()) === 0) {
    await Restaurant.insertMany([
      {
        name: 'CHEFNAVI Central Kitchen — RS Puram',
        branchCode: 'CN-IND-01',
        address: '42 DB Road, RS Puram',
        city: 'Coimbatore',
        phone: '+91 422 412 9876',
        openHours: '10:00 AM – 11:30 PM',
        cuisineType: 'Multi-Cuisine Gourmet',
        rating: 4.9,
        isOpen: true,
        pickupLocation: { lat: 11.0085, lng: 76.951 },
        geo: { type: 'Point', coordinates: [76.951, 11.0085] },
      },
      {
        name: 'CHEFNAVI Cloud Kitchen — Gandhipuram',
        branchCode: 'CN-KOR-02',
        address: '18 Crosscut Road, Gandhipuram',
        city: 'Coimbatore',
        phone: '+91 422 419 2211',
        openHours: '11:00 AM – 11:30 PM',
        cuisineType: 'Wood-Fired & Bowls',
        rating: 4.8,
        isOpen: true,
        pickupLocation: { lat: 11.0183, lng: 76.9685 },
        geo: { type: 'Point', coordinates: [76.9685, 11.0183] },
      },
    ]);
    console.log('[CHEFNAVI Seed] Inserted restaurants.');
  }

  const sampleRestaurant = await Restaurant.findOne({ branchCode: 'CN-IND-01' });
  if (sampleRestaurant) {
    await Dish.updateMany(
      { slug: { $in: SAMPLE_DISHES.map((dish) => dish.slug) }, restaurant: null },
      { $set: { restaurant: sampleRestaurant._id } }
    );
  }

  if ((await DeliveryPartner.countDocuments()) === 0) {
    await DeliveryPartner.insertMany([
      { name: 'Karthik Rao', phone: '+91 98450 11223', vehicleType: 'EV', vehicleNumber: 'TN-38-EV-4412', zone: 'RS Puram', status: 'Available', completedDeliveries: 148 },
      { name: 'Meera Nair', phone: '+91 98451 33445', vehicleType: 'Scooter', vehicleNumber: 'TN-38-HM-8821', zone: 'Gandhipuram', status: 'On Delivery', completedDeliveries: 212 },
      { name: 'Suresh Kumar', phone: '+91 98452 55667', vehicleType: 'Bike', vehicleNumber: 'TN-37-JX-1904', zone: 'Peelamedu', status: 'Available', completedDeliveries: 94 },
    ]);
    console.log('[CHEFNAVI Seed] Inserted delivery partners.');
  }

  if ((await Coupon.countDocuments()) === 0) {
    await Coupon.insertMany([
      { code: 'CHEF20', description: '20% off on gourmet orders above ₹299', discountPercent: 20, minOrderAmount: 299, maxDiscount: 500, isActive: true },
      { code: 'CHEF10', description: '10% off on all gourmet orders', discountPercent: 10, minOrderAmount: 199, maxDiscount: 300, isActive: true },
      { code: 'NAVI15', description: '15% off on orders above ₹499', discountPercent: 15, minOrderAmount: 499, maxDiscount: 500, isActive: true },
    ]);
    console.log('[CHEFNAVI Seed] Inserted coupons.');
  }

  if ((await Order.countDocuments()) === 0) {
    const sampleDishes = await Dish.find().limit(3);
    if (sampleDishes.length >= 2) {
      await Order.insertMany([
        {
          orderNumber: 'CN-842190',
          user: null,
          customerInfo: {
            name: 'Aarav Sharma',
            phone: '+91 98765 43210',
            address: '42 DB Road, RS Puram',
            city: 'Coimbatore',
          },
          items: [
            { dish: sampleDishes[0]._id, name: sampleDishes[0].name, price: sampleDishes[0].price, quantity: 1, image: sampleDishes[0].image },
            { dish: sampleDishes[1]._id, name: sampleDishes[1].name, price: sampleDishes[1].price, quantity: 1, image: sampleDishes[1].image },
          ],
          subtotal: sampleDishes[0].price + sampleDishes[1].price,
          deliveryFee: 0,
          tax: Math.round((sampleDishes[0].price + sampleDishes[1].price) * 0.05),
          total: sampleDishes[0].price + sampleDishes[1].price + Math.round((sampleDishes[0].price + sampleDishes[1].price) * 0.05),
          paymentMethod: 'UPI',
          paymentStatus: 'Paid',
          deliveryPartner: { name: 'Karthik Rao', phone: '+91 98450 11223' },
          status: 'Delivered',
        },
        {
          orderNumber: 'CN-915304',
          user: null,
          customerInfo: {
            name: 'Priya Menon',
            phone: '+91 99001 77889',
            address: '14th Cross, Gandhipuram',
            city: 'Coimbatore',
          },
          items: [
            { dish: sampleDishes[0]._id, name: sampleDishes[0].name, price: sampleDishes[0].price, quantity: 2, image: sampleDishes[0].image },
          ],
          subtotal: sampleDishes[0].price * 2,
          deliveryFee: 0,
          tax: Math.round(sampleDishes[0].price * 2 * 0.05),
          total: sampleDishes[0].price * 2 + Math.round(sampleDishes[0].price * 2 * 0.05),
          paymentMethod: 'Card',
          paymentStatus: 'Paid',
          deliveryPartner: { name: 'Meera Nair', phone: '+91 98451 33445' },
          status: 'Preparing',
        },
      ]);
      console.log('[CHEFNAVI Seed] Inserted sample orders.');
    }
  }

  if (closeAfter) {
    await disconnectDB();
  }
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ closeAfter: true }))
    .then(() => {
      console.log('[CHEFNAVI Seed] Complete.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[CHEFNAVI Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase, SAMPLE_DISHES };
