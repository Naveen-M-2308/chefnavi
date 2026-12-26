const express = require('express');
const Dish = require('../models/Dish');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateObjectId, escapeRegex } = require('../middleware/security');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { category, search, veg, spicy, featured, sort } = req.query;
    const filter = { inStock: true };

    if (category && category !== 'All') {
      filter.category = category;
    }
    if (veg === 'true') {
      filter.isVeg = true;
    }
    if (spicy === 'true') {
      filter.isSpicy = true;
    }
    if (featured === 'true') {
      filter.isFeatured = true;
    }
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim().slice(0, 80)), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { tags: regex }, { category: regex }];
    }

    let sortObj = { isFeatured: -1, rating: -1 };
    if (sort === 'price_asc') sortObj = { price: 1 };
    else if (sort === 'price_desc') sortObj = { price: -1 };
    else if (sort === 'rating') sortObj = { rating: -1, reviewCount: -1 };

    const dishes = await Dish.find(filter).sort(sortObj);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ dishes, count: dishes.length });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dishes.', error: err.message });
  }
});

router.get('/:id', validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findById(req.params.id);
    if (!dish) {
      return res.status(404).json({ message: 'Dish not found.' });
    }
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ dish });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dish.', error: err.message });
  }
});

const ALLOWED_DISH_FIELDS = [
  'name', 'slug', 'description', 'category', 'price', 'originalPrice',
  'prepTime', 'calories', 'isVeg', 'isSpicy', 'isFeatured', 'inStock',
  'image', 'tags', 'restaurant',
];
const pickDish = (body) =>
  Object.fromEntries(ALLOWED_DISH_FIELDS.filter((k) => Object.hasOwn(body, k)).map((k) => [k, body[k]]));

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const dish = await Dish.create(pickDish(req.body));
    res.status(201).json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to create dish.', error: err.message });
  }
});

router.put('/:id', requireAuth, requireAdmin, validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findByIdAndUpdate(req.params.id, pickDish(req.body), { returnDocument: 'after', runValidators: true });
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update dish.', error: err.message });
  }
});

router.delete('/:id', requireAuth, requireAdmin, validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findByIdAndDelete(req.params.id);
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ message: 'Dish deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete dish.', error: err.message });
  }
});

module.exports = router;
