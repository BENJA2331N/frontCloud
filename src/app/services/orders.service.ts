import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface OrderItem {
  productoId: number;
  cantidad: number;
  precioUnitario: number;
}

export interface Order {
  id?: number;
  estado?: string;
  items: OrderItem[];
  total?: number;
  /** Dueño del pedido; permite que cada cliente vea solo sus compras. */
  clienteId?: string;
}

const ORDERS_STORAGE_KEY = 'pedidos360_orders_cache_v3';

const DEFAULT_ORDERS: Order[] = [
  {
    id: 101,
    estado: 'CREADO',
    clienteId: 'demo-cliente-1',
    items: [
      { productoId: 1, cantidad: 1, precioUnitario: 1450000 },
      { productoId: 4, cantidad: 1, precioUnitario: 95000 }
    ]
  },
  {
    id: 102,
    estado: 'EN_PREPARACION',
    clienteId: 'demo-cliente-2',
    items: [
      { productoId: 2, cantidad: 2, precioUnitario: 420000 }
    ]
  },
  {
    id: 103,
    estado: 'DESPACHADO',
    clienteId: 'demo-cliente-3',
    items: [
      { productoId: 3, cantidad: 1, precioUnitario: 135000 },
      { productoId: 5, cantidad: 1, precioUnitario: 260000 }
    ]
  }
];

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private baseUrl = `${environment.apiBaseUrl}/api/orders`;

  private getHeaders(): HttpHeaders {
    const role = this.authService.isAdmin() ? 'ADMIN' : (this.authService.isOperador() ? 'OPERADOR' : 'CLIENTE');
    return new HttpHeaders({ 'X-User-Role': role });
  }

  private getLocal(): Order[] {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(DEFAULT_ORDERS));
    return [...DEFAULT_ORDERS];
  }

  private saveLocal(orders: Order[]): void {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  }

  /** Pedidos del usuario autenticado (un cliente nunca ve pedidos ajenos). */
  getMine(): Observable<Order[]> {
    const userId = this.authService.getUserId();
    const propios = () => this.getLocal().filter((o) => !!userId && o.clienteId === userId);
    return this.http.get<Order[]>(`${this.baseUrl}/mine`, { headers: this.getHeaders() }).pipe(
      map((remote) => (Array.isArray(remote) ? remote : propios())),
      catchError(() => of(propios()))
    );
  }

  /** Todos los pedidos (solo uso operativo: OPERADOR / ADMIN). */
  getAll(): Observable<Order[]> {
    return this.http.get<Order[]>(this.baseUrl, { headers: this.getHeaders() }).pipe(
      map((remote) => {
        if (Array.isArray(remote)) {
          this.saveLocal(remote);
          return remote;
        }
        return this.getLocal();
      }),
      catchError(() => of(this.getLocal()))
    );
  }

  create(order: Order): Observable<Order> {
    return this.http.post<Order>(this.baseUrl, order, { headers: this.getHeaders() }).pipe(
      tap((saved) => {
        const list = this.getLocal();
        list.unshift(saved);
        this.saveLocal(list);
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0) {
          const list = this.getLocal();
          const nextId = list.reduce((max, o) => Math.max(max, o.id || 100), 100) + 1;
          const created: Order = {
            id: nextId,
            estado: 'CREADO',
            clienteId: this.authService.getUserId(),
            items: order.items
          };
          list.unshift(created);
          this.saveLocal(list);
          return of(created);
        }
        return throwError(() => err);
      })
    );
  }

  updateStatus(id: number, estado: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/${id}/status`, { estado }, { headers: this.getHeaders() }).pipe(
      tap(() => {
        const list = this.getLocal().map((o) => (o.id === id ? { ...o, estado } : o));
        this.saveLocal(list);
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0) {
          const list = this.getLocal().map((o) => (o.id === id ? { ...o, estado } : o));
          this.saveLocal(list);
          return of({ id, estado });
        }
        return throwError(() => err);
      })
    );
  }
}
