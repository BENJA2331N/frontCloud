import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { CartItem, CartService } from '../services/cart.service';
import { CatalogService } from '../services/catalog.service';
import { OrdersService } from '../services/orders.service';
import { AuthService } from '../services/auth.service';

/**
 * Carrito de compras. Es público: cualquiera puede armar su carrito sin iniciar sesión.
 * Solo al confirmar la compra se solicita autenticación (el carrito se conserva).
 */
@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="cart-page">
      <a routerLink="/catalog" class="back-link">← Seguir comprando</a>

      <div class="cart-card">
        <h1>Mi carrito</h1>
        <p class="subtitle">Revisa tus productos antes de confirmar. Solo puedes comprar hasta el stock disponible.</p>

        <div *ngIf="mensaje()" class="banner" [class.banner-error]="esError()">{{ mensaje() }}</div>

        <div *ngIf="cart.items().length === 0" class="empty">
          <div class="empty-icon">🛒</div>
          <p>Tu carrito está vacío.</p>
          <a routerLink="/catalog" class="btn-main">Ver catálogo</a>
        </div>

        <table *ngIf="cart.items().length > 0">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Precio</th>
              <th>Cantidad</th>
              <th>Subtotal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let item of cart.items()">
              <td>
                <div class="name">{{ item.nombre }}</div>
                <div class="stock-note">Disponibles: {{ item.stockDisponible }}</div>
              </td>
              <td>{{ item.precioUnitario | currency:'CLP':'$':'1.0-0' }}</td>
              <td>
                <div class="qty">
                  <button type="button" (click)="cambiar(item, -1)">-</button>
                  <span>{{ item.cantidad }}</span>
                  <button type="button" (click)="cambiar(item, 1)" [disabled]="item.cantidad >= item.stockDisponible">+</button>
                </div>
              </td>
              <td class="subtotal">{{ item.cantidad * item.precioUnitario | currency:'CLP':'$':'1.0-0' }}</td>
              <td><button type="button" class="btn-remove" (click)="cart.remove(item.productoId)">Quitar</button></td>
            </tr>
          </tbody>
        </table>

        <div *ngIf="cart.items().length > 0" class="summary">
          <div class="total">Total: <strong>{{ cart.total() | currency:'CLP':'$':'1.0-0' }}</strong></div>
          <button type="button" class="btn-main" (click)="confirmar()" [disabled]="procesando()">
            {{ authService.isLoggedIn() ? 'Confirmar compra' : 'Iniciar sesión para comprar' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .cart-page { max-width: 900px; margin: 0 auto; padding: 1.5rem 1rem; }
    .back-link { color: #2563eb; text-decoration: none; font-weight: 500; font-size: 0.9rem; }
    .cart-card { background: #fff; border-radius: 1rem; padding: 1.75rem; margin-top: 1rem; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08); }
    h1 { margin: 0; font-size: 1.6rem; color: #0f172a; }
    .subtitle { margin: 0.25rem 0 1.25rem; color: #64748b; font-size: 0.9rem; }
    .banner { padding: 0.75rem 1rem; border-radius: 0.5rem; margin-bottom: 1rem; background: #ecfdf5; color: #065f46; border: 1px solid #10b981; }
    .banner-error { background: #fef2f2; color: #991b1b; border-color: #ef4444; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: 0.75rem; text-transform: uppercase; color: #64748b; padding: 0.5rem; border-bottom: 1px solid #e2e8f0; }
    td { padding: 0.75rem 0.5rem; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    .name { font-weight: 600; color: #0f172a; }
    .stock-note { font-size: 0.75rem; color: #64748b; }
    .qty { display: inline-flex; align-items: center; gap: 0.5rem; }
    .qty button { width: 28px; height: 28px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f8fafc; cursor: pointer; font-weight: 700; }
    .qty button:disabled { opacity: 0.4; cursor: not-allowed; }
    .subtotal { font-weight: 600; }
    .btn-remove { background: #fee2e2; color: #b91c1c; border: none; padding: 0.35rem 0.75rem; border-radius: 6px; cursor: pointer; font-size: 0.8rem; font-weight: 600; }
    .summary { display: flex; justify-content: space-between; align-items: center; margin-top: 1.25rem; flex-wrap: wrap; gap: 1rem; }
    .total { font-size: 1.15rem; color: #0f172a; }
    .btn-main { display: inline-block; background: #2563eb; color: #fff; border: none; padding: 0.75rem 1.5rem; border-radius: 0.6rem; font-weight: 600; cursor: pointer; text-decoration: none; }
    .btn-main:disabled { opacity: 0.6; cursor: not-allowed; }
    .empty { text-align: center; padding: 2rem 0; color: #64748b; }
    .empty-icon { font-size: 2.5rem; }
  `]
})
export class CartComponent implements OnInit {
  cart = inject(CartService);
  authService = inject(AuthService);
  private catalogService = inject(CatalogService);
  private ordersService = inject(OrdersService);
  private router = inject(Router);

  mensaje = signal('');
  esError = signal(false);
  procesando = signal(false);

  ngOnInit(): void {
    this.catalogService.getAll().subscribe((productos) => {
      const avisos = this.cart.sincronizar(productos);
      if (avisos.length > 0) {
        this.mostrar(avisos.join(' '), true);
      }
    });
  }

  cambiar(item: CartItem, delta: number): void {
    const r = this.cart.setCantidad(item.productoId, item.cantidad + delta);
    if (!r.ok) {
      this.mostrar(r.message, true);
    } else {
      this.mensaje.set('');
    }
  }

  confirmar(): void {
    if (this.cart.items().length === 0) {
      return;
    }
    if (!this.authService.isLoggedIn()) {
      // El carrito queda guardado en el navegador y se recupera al volver del login.
      this.authService.login();
      return;
    }

    this.procesando.set(true);
    this.catalogService.getAll().subscribe({
      next: (productos) => {
        // Revalida contra el stock vigente: si no alcanza, no se permite la compra.
        const avisos = this.cart.sincronizar(productos);
        if (avisos.length > 0) {
          this.mostrar(avisos.join(' ') + ' Revisa tu carrito y vuelve a confirmar.', true);
          this.procesando.set(false);
          return;
        }

        const actuales = this.cart.items();
        const pedido = {
          items: actuales.map((i) => ({
            productoId: i.productoId,
            cantidad: i.cantidad,
            precioUnitario: i.precioUnitario
          }))
        };

        this.ordersService.create(pedido).subscribe({
          next: () => {
            this.catalogService.reserveStock(actuales.map((i) => ({ productoId: i.productoId, cantidad: i.cantidad })));
            this.cart.clear();
            this.procesando.set(false);
            this.router.navigate(['/orders']);
          },
          error: () => {
            this.mostrar('No se pudo registrar tu pedido. Intenta nuevamente.', true);
            this.procesando.set(false);
          }
        });
      },
      error: () => {
        this.mostrar('No se pudo validar el stock. Intenta nuevamente.', true);
        this.procesando.set(false);
      }
    });
  }

  private mostrar(texto: string, error: boolean): void {
    this.mensaje.set(texto);
    this.esError.set(error);
  }
}

