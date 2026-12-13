import { Counter, Rate, Trend } from 'k6/metrics';

export const registerDuration = new Trend('register_duration', true);
export const loginDuration = new Trend('login_duration', true);
export const checkoutDuration = new Trend('checkout_duration', true);
export const registerSuccess = new Rate('register_success');
export const ordersCreated = new Counter('orders_created');
