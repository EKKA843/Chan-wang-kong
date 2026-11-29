import { Route, Routes } from 'react-router';
import Layout from './components/layout/Layout.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminOrderDetail from './pages/admin/AdminOrderDetail.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import AdminProducts from './pages/admin/AdminProducts.jsx';
import AdminCategories from './pages/admin/AdminCategories.jsx';
import AdminChat from './pages/admin/AdminChat.jsx';
import AdminProfile from './pages/admin/AdminProfile.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import ProductForm from './pages/admin/ProductForm.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import Orders from './pages/Orders.jsx';
import Addresses from './pages/Addresses.jsx';
import Privacy from './pages/Privacy.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import SellerProfile from './pages/SellerProfile.jsx';

const authed = (el, admin = false) => <RequireAuth admin={admin}>{el}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="products/:id" element={<ProductDetail />} />
        <Route path="sellers/:id" element={<SellerProfile />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={authed(<Checkout />)} />
        <Route path="orders" element={authed(<Orders />)} />
        <Route path="addresses" element={authed(<Addresses />)} />
        <Route path="orders/:id" element={authed(<OrderDetail />)} />

        <Route path="admin" element={authed(<AdminLayout />, true)}>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetail />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="chat" element={<AdminChat />} />
          <Route path="chat/:id" element={<AdminChat />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
