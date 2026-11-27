import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  createAddress,
  deleteAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
} from '../services/addresses.js';

const router = Router();
router.use(requireUser);

router.get('/', (req, res) => {
  res.json(listAddresses(req.userId));
});

router.post('/', (req, res) => {
  res.status(201).json(createAddress(req.userId, req.body));
});

router.put('/:id', (req, res) => {
  res.json(updateAddress(req.userId, Number(req.params.id), req.body));
});

router.post('/:id/default', (req, res) => {
  setDefaultAddress(req.userId, Number(req.params.id));
  res.json(listAddresses(req.userId));
});

router.delete('/:id', (req, res) => {
  deleteAddress(req.userId, Number(req.params.id));
  res.json(listAddresses(req.userId));
});

export default router;
