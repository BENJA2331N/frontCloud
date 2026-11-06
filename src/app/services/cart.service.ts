import { Injectable, computed, signal } from '@angular/core';
import { Product } from './catalog.service';

export interface CartItem {
  productoId: number;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  /** Stock conocido al momento de agregar/sincronizar; limita la cantidad comprable. */
  stockDisponible: number;
}

export interface CartResult {
  ok: boolean;
  message: string;
}

const CART_KEY = 'pedidos360_cart_v1';

/**
 * Carrito de compras del cliente. Se guarda en localStorage para que sobreviva
 * a la redirección de inicio de sesión de Microsoft. Nunca permite superar el stock.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  readonly items = signal<CartItem[]>(this.cargar());
  readonly count = computed(() => this.items().reduce((acc, i) => acc + i.cantidad, 0));
  readonly total = computed(() => this.items().reduce((acc, i) => acc + i.cantidad * i.precioUnitario, 0));

  private cargar(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private guardar(lista: CartItem[]): void {
    this.items.set(lista);
    localStorage.setItem(CART_KEY, JSON.stringify(lista));
  }

  add(producto: Product, cantidad = 1): CartResult {
    if (!producto.id) {
      return { ok: false, message: 'Producto inválido.' };
    }
    const stock = producto.stock ?? 0;
    if (stock <= 0) {
      return { ok: false, message: `"${producto.nombre}" no tiene stock disponible.` };
    }
    const lista = [...this.items()];
    const idx = lista.findIndex((i) => i.productoId === producto.id);
    const enCarrito = idx >= 0 ? lista[idx].cantidad : 0;

    if (enCarrito + cantidad > stock) {
      const extra = enCarrito > 0 ? ` y ya tienes ${enCarrito} en tu carrito` : '';
      return { ok: false, message: `Solo hay ${stock} unidad(es) disponible(s) de "${producto.nombre}"${extra}.` };
    }

    const item: CartItem = {
      productoId: producto.id,
      nombre: producto.nombre,
      precioUnitario: producto.precio,
      cantidad: enCarrito + cantidad,
      stockDisponible: stock
    };
    if (idx >= 0) {
      lista[idx] = item;
    } else {
      lista.push(item);
    }
    this.guardar(lista);
    return { ok: true, message: `"${producto.nombre}" agregado al carrito.` };
  }

  setCantidad(productoId: number, cantidad: number): CartResult {
    const lista = [...this.items()];
    const idx = lista.findIndex((i) => i.productoId === productoId);
    if (idx < 0) {
      return { ok: false, message: 'El producto ya no está en el carrito.' };
    }
    if (cantidad <= 0) {
      this.remove(productoId);
      return { ok: true, message: 'Producto quitado del carrito.' };
    }
    if (cantidad > lista[idx].stockDisponible) {
      return { ok: false, message: `Solo hay ${lista[idx].stockDisponible} unidad(es) disponible(s) de "${lista[idx].nombre}".` };
    }
    lista[idx] = { ...lista[idx], cantidad };
    this.guardar(lista);
    return { ok: true, message: '' };
  }

  remove(productoId: number): void {
    this.guardar(this.items().filter((i) => i.productoId !== productoId));
  }

  clear(): void {
    this.guardar([]);
  }

  /**
   * Ajusta el carrito al stock/precio actual del catálogo.
   * Devuelve los avisos de los ajustes realizados (vacío si todo estaba en orden).
   */
  sincronizar(productos: Product[]): string[] {
    const avisos: string[] = [];
    const resultado: CartItem[] = [];

    for (const item of this.items()) {
      const p = productos.find((x) => x.id === item.productoId);
      if (!p || (p.stock ?? 0) <= 0) {
        avisos.push(`"${item.nombre}" ya no tiene stock y fue quitado del carrito.`);
        continue;
      }
      let cantidad = item.cantidad;
      if (cantidad > p.stock) {
        cantidad = p.stock;
        avisos.push(`Ajustamos "${item.nombre}" a ${cantidad} unidad(es) por stock disponible.`);
      }
      resultado.push({
        productoId: item.productoId,
        nombre: p.nombre,
        precioUnitario: p.precio,
        cantidad,
        stockDisponible: p.stock
      });
    }
    this.guardar(resultado);
    return avisos;
  }
}

