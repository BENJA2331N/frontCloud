import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { OrdersComponent } from './orders/orders.component';
import { CatalogComponent } from './catalog/catalog.component';
import { CartComponent } from './cart/cart.component';
import { RabbitAdminComponent } from './rabbit-admin/rabbit-admin.component';
import { KafkaAdminComponent } from './kafka-admin/kafka-admin.component';
import { roleGuard } from './guards/role.guard';

/**
 * Catálogo, carrito e inicio son públicos (no fuerzan el login de Microsoft).
 * /orders carga sin redirigir: si no hay sesión muestra un aviso para iniciar sesión.
 * /rabbit-admin está restringido al rol ADMIN.
 */
export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'inicio', component: DashboardComponent },
  { path: 'dashboard', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'catalog', component: CatalogComponent },
  { path: 'cart', component: CartComponent },
  { path: 'orders', component: OrdersComponent },
  { path: 'rabbit-admin', component: RabbitAdminComponent, canActivate: [roleGuard], data: { roles: ['ADMIN'] } },
  { path: 'kafka-admin', component: KafkaAdminComponent, canActivate: [roleGuard], data: { roles: ['ADMIN'] } },
  { path: '', redirectTo: '/inicio', pathMatch: 'full' },
  { path: '**', redirectTo: '/inicio' }
];
