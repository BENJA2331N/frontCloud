import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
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
  { id: 1, nombre: 'Notebook Gamer ASUS ROG Strix G16', descripcion: 'Intel Core i7-13650HX, 16GB DDR5, 1TB SSD NVMe, RTX 4060 8GB', precio: 1299990, stock: 12, activo: true },
  { id: 2, nombre: 'Monitor LG UltraGear 27" QHD 165Hz', descripcion: 'Panel IPS 1ms, G-Sync Compatible, HDR10, DisplayPort + HDMI', precio: 269990, stock: 25, activo: true },
  { id: 3, nombre: 'Teclado Mecánico Keychron K8 Pro RGB', descripcion: 'Switches Gateron Red Hot-Swappable, Bluetooth 5.1 / USB-C, Aluminio', precio: 94990, stock: 35, activo: true },
  { id: 4, nombre: 'Mouse Inalámbrico Logitech G Pro X Superlight', descripcion: 'Sensor HERO 25K, ultraligero 63g, batería 70 horas', precio: 114990, stock: 40, activo: true },
  { id: 5, nombre: 'Audífonos Sony WH-1000XM5 Noise Cancelling', descripcion: 'Cancelación activa de ruido líder, 30h batería, carga rápida USB-C', precio: 299990, stock: 18, activo: true },
  { id: 6, nombre: 'Silla Ergonómica Cougar Argo One', descripcion: 'Soporte lumbar dinámico, malla transpirable, reposabrazos 3D', precio: 349990, stock: 8, activo: true }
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
        const local = this.getLocal();
        if (local.length > 0) return local;
        if (remote && remote.length > 0) {
          this.saveLocal(remote);
          return remote;
        }
        return local;
      }),
      catchError(() => of(this.getLocal()))
    );
  }

  /** Descuenta del stock las unidades compradas (nunca deja el stock en negativo). */
  reserveStock(items: { productoId: number; cantidad: number }[]): void {
    const list = this.getLocal().map((p) => {
      const comprado = items.find((i) => i.productoId === p.id);
      return comprado ? { ...p, stock: Math.max(0, p.stock - comprado.cantidad) } : p;
    });
    this.saveLocal(list);
  }

  create(product: Product): Observable<Product> {
    const list = this.getLocal();
    const nextId = list.reduce((max, p) => Math.max(max, p.id || 0), 0) + 1;
    const created: Product = { ...product, id: nextId, activo: true };
    list.push(created);
    this.saveLocal(list);

    return this.http.post<Product>(this.baseUrl, product, { headers: this.getHeaders() }).pipe(
      catchError(() => of(created))
    );
  }

  update(id: number, product: Product): Observable<Product> {
    const list = this.getLocal().map((p) => (p.id === id ? { ...p, ...product, id } : p));
    this.saveLocal(list);
    const updated: Product = { ...product, id };

    return this.http.put<Product>(`${this.baseUrl}/${id}`, product, { headers: this.getHeaders() }).pipe(
      catchError(() => of(updated))
    );
  }

  delete(id: number): Observable<any> {
    const list = this.getLocal().filter((p) => p.id !== id);
    this.saveLocal(list);

    return this.http.delete(`${this.baseUrl}/${id}`, { headers: this.getHeaders() }).pipe(
      catchError(() => of({ deleted: true }))
    );
  }
}
