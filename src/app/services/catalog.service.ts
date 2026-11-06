import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface Product {
  id?: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  stock: number;
  activo?: boolean;
}

const STORAGE_KEY = 'pedidos360_catalog_cache_v3';

const DEFAULT_PRODUCTS: Product[] = [
  { id: 1, nombre: 'Laptop Dell Precision 5570', descripcion: 'Workstation empresarial Core i7, 32GB RAM, 1TB NVMe', precio: 1450000, stock: 15, activo: true },
  { id: 2, nombre: 'Monitor UltraSharp 27" 4K USB-C', descripcion: 'Monitor IPS UHD con Hub USB-C 90W Power Delivery', precio: 420000, stock: 25, activo: true },
  { id: 3, nombre: 'Teclado Mecánico Logitech MX Mechanical', descripcion: 'Teclado inalámbrico retroiluminado táctil silencioso', precio: 135000, stock: 40, activo: true },
  { id: 4, nombre: 'Mouse Logitech MX Master 3S', descripcion: 'Mouse ergonómico inalámbrico 8000 DPI silencioso', precio: 95000, stock: 50, activo: true },
  { id: 5, nombre: 'Docking Station Thunderbolt 4 Dell WD22TB4', descripcion: 'Estación de acoplamiento modular Thunderbolt 4 130W', precio: 260000, stock: 20, activo: true },
  { id: 6, nombre: 'Auriculares Jabra Evolve2 65', descripcion: 'Headset inalámbrico con cancelación de ruido certificada MS Teams', precio: 180000, stock: 30, activo: true }
];

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private baseUrl = `${environment.apiBaseUrl}/api/catalog/products`;

  private getHeaders(): HttpHeaders {
    const role = this.authService.isAdmin() ? 'ADMIN' : (this.authService.isOperador() ? 'OPERADOR' : 'CLIENTE');
    return new HttpHeaders({ 'X-User-Role': role });
  }

  private getLocal(): Product[] {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PRODUCTS));
    return [...DEFAULT_PRODUCTS];
  }

  private saveLocal(products: Product[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
  }

  getAll(): Observable<Product[]> {
    return this.http.get<Product[]>(this.baseUrl).pipe(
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

  /** Actualiza la caché local tras reservar unidades (el descuento real ocurre en el backend al aceptar la orden). */
  reserveStock(items: { productoId: number; cantidad: number }[]): void {
    const list = this.getLocal().map((p) => {
      const comprado = items.find((i) => i.productoId === p.id);
      return comprado ? { ...p, stock: Math.max(0, p.stock - comprado.cantidad) } : p;
    });
    this.saveLocal(list);
  }

  create(product: Product): Observable<Product> {
    return this.http.post<Product>(this.baseUrl, product, { headers: this.getHeaders() }).pipe(
      tap((saved) => {
        const list = this.getLocal();
        list.push(saved);
        this.saveLocal(list);
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0) {
          const list = this.getLocal();
          const nextId = list.reduce((max, p) => Math.max(max, p.id || 0), 0) + 1;
          const created: Product = { ...product, id: nextId, activo: true };
          list.push(created);
          this.saveLocal(list);
          return of(created);
        }
        return throwError(() => err);
      })
    );
  }

  update(id: number, product: Product): Observable<Product> {
    return this.http.put<Product>(`${this.baseUrl}/${id}`, product, { headers: this.getHeaders() }).pipe(
      tap((saved) => {
        const list = this.getLocal().map((p) => (p.id === id ? { ...p, ...saved, id } : p));
        this.saveLocal(list);
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0) {
          const updated: Product = { ...product, id };
          const list = this.getLocal().map((p) => (p.id === id ? { ...p, ...updated } : p));
          this.saveLocal(list);
          return of(updated);
        }
        return throwError(() => err);
      })
    );
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}/${id}`, { headers: this.getHeaders() }).pipe(
      tap(() => {
        this.saveLocal(this.getLocal().filter((p) => p.id !== id));
      }),
      catchError((err: HttpErrorResponse) => {
        if (err.status === 0) {
          this.saveLocal(this.getLocal().filter((p) => p.id !== id));
          return of({ deleted: true });
        }
        return throwError(() => err);
      })
    );
  }
}
