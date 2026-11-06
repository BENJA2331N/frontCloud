import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { RabbitAdminService, ExchangeAdminRequest } from '../services/rabbit-admin.service';

interface AdminLogEntry {
  hora: string;
  operacion: string;
  detalle: string;
  ok: boolean;
}

@Component({
  selector: 'app-rabbit-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="rabbit-page">
      <div class="header-nav">
        <a routerLink="/inicio" class="back-link">← Volver al Inicio</a>
      </div>

      <div class="page-header">
        <div>
          <h1>Administración de RabbitMQ</h1>
          <p class="subtitle">Creación y eliminación de colas, exchanges y bindings vía BFF → ms-pedidos360-rabbit-admin</p>
        </div>
        <span class="role-badge">🛡️ Solo ADMIN (JWT)</span>
      </div>

      <div *ngIf="mensaje()" class="banner" [class.banner-error]="esError()">
        {{ mensaje() }}
      </div>

      <div class="cards-grid">
        <!-- COLAS -->
        <section class="admin-card">
          <h2>📥 Colas (Queues)</h2>
          <p class="card-desc">Declara una cola durable o temporal, con soporte opcional para Dead Letter Exchange (DLX).</p>

          <div class="field">
            <label>Nombre de la cola *</label>
            <input [(ngModel)]="queueName" placeholder="Ej. pedidos360.demo.queue">
          </div>
          <div class="field-inline">
            <label class="checkbox-label">
              <input type="checkbox" [(ngModel)]="queueDurable"> Cola durable
            </label>
          </div>
          <div class="field">
            <label>Dead Letter Exchange (opcional)</label>
            <input [(ngModel)]="queueDlx" placeholder="Ej. pedidos360.demo.dlx">
          </div>
          <div class="field">
            <label>Dead Letter Routing Key (opcional)</label>
            <input [(ngModel)]="queueDlqKey" placeholder="Ej. pedidos360.demo.dlq.key">
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" (click)="crearCola()" [disabled]="cargando()">+ Crear Cola</button>
            <button type="button" class="btn-danger" (click)="eliminarCola()" [disabled]="cargando()">Eliminar Cola</button>
          </div>
        </section>

        <!-- EXCHANGES -->
        <section class="admin-card">
          <h2>🔀 Exchanges</h2>
          <p class="card-desc">Declara o elimina exchanges durables de tipo <code>direct</code>, <code>topic</code> o <code>fanout</code>.</p>

          <div class="field">
            <label>Nombre del exchange *</label>
            <input [(ngModel)]="exchangeName" placeholder="Ej. pedidos360.demo.exchange">
          </div>
          <div class="field">
            <label>Tipo de exchange *</label>
            <select [(ngModel)]="exchangeType">
              <option value="direct">direct</option>
              <option value="topic">topic</option>
              <option value="fanout">fanout</option>
            </select>
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" (click)="crearExchange()" [disabled]="cargando()">+ Crear Exchange</button>
            <button type="button" class="btn-danger" (click)="eliminarExchange()" [disabled]="cargando()">Eliminar Exchange</button>
          </div>
        </section>

        <!-- BINDINGS -->
        <section class="admin-card">
          <h2>🔗 Bindings</h2>
          <p class="card-desc">Enlaza o desenlaza una cola existente con un exchange mediante su routing key.</p>

          <div class="field">
            <label>Cola destino (queueName) *</label>
            <input [(ngModel)]="bindingQueue" placeholder="Ej. pedidos360.demo.queue">
          </div>
          <div class="field">
            <label>Exchange origen (exchangeName) *</label>
            <input [(ngModel)]="bindingExchange" placeholder="Ej. pedidos360.demo.exchange">
          </div>
          <div class="field">
            <label>Routing Key *</label>
            <input [(ngModel)]="bindingRoutingKey" placeholder="Ej. pedidos360.demo.evento">
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" (click)="crearBinding()" [disabled]="cargando()">+ Crear Binding</button>
            <button type="button" class="btn-danger" (click)="eliminarBinding()" [disabled]="cargando()">Eliminar Binding</button>
          </div>
        </section>
      </div>

      <section *ngIf="historial().length > 0" class="log-box">
        <h3>Registro de operaciones recientes</h3>
        <ul>
          <li *ngFor="let item of historial()" [class.log-err]="!item.ok">
            <span class="log-time">{{ item.hora }}</span>
            <strong>{{ item.operacion }}</strong>: {{ item.detalle }}
          </li>
        </ul>
      </section>
    </div>
  `,
  styles: [`
    .rabbit-page { max-width: 1100px; margin: 2rem auto; padding: 2rem; background: #fff; border: 1px solid #e2e8f0; border-radius: 1rem; color: #1e293b; }
    .header-nav { margin-bottom: 1rem; }
    .back-link { color: #64748b; text-decoration: none; font-size: 0.9rem; font-weight: 500; }
    .back-link:hover { color: #2563eb; }
    .page-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 1.25rem; margin-bottom: 1.5rem; }
    h1 { margin: 0; font-size: 1.7rem; color: #0f172a; }
    .subtitle { margin: 0.3rem 0 0; color: #64748b; font-size: 0.9rem; }
    .role-badge { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 0.4rem 0.9rem; border-radius: 2rem; font-size: 0.8rem; font-weight: 700; }
    .banner { padding: 0.85rem 1.1rem; border-radius: 0.6rem; margin-bottom: 1.5rem; background: #ecfdf5; color: #065f46; border: 1px solid #10b981; font-weight: 500; }
    .banner-error { background: #fef2f2; color: #991b1b; border-color: #ef4444; }
    .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.25rem; }
    .admin-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 0.85rem; padding: 1.35rem; display: flex; flex-direction: column; gap: 0.85rem; }
    .admin-card h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .card-desc { margin: 0; font-size: 0.83rem; color: #64748b; line-height: 1.4; }
    .field { display: flex; flex-direction: column; gap: 0.35rem; }
    .field label { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #475569; letter-spacing: 0.03em; }
    .field input, .field select { background: #fff; border: 1px solid #cbd5e1; border-radius: 0.5rem; padding: 0.6rem 0.8rem; font-size: 0.9rem; color: #0f172a; }
    .field-inline { display: flex; align-items: center; }
    .checkbox-label { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.88rem; color: #334155; font-weight: 500; cursor: pointer; }
    .btn-row { display: flex; gap: 0.6rem; margin-top: auto; padding-top: 0.5rem; }
    .btn-primary, .btn-danger { flex: 1; padding: 0.65rem 0.9rem; border-radius: 0.5rem; border: none; font-weight: 600; font-size: 0.85rem; cursor: pointer; }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-primary:hover { background: #1d4ed8; }
    .btn-danger { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
    .btn-danger:hover { background: #ef4444; color: #fff; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .log-box { margin-top: 1.75rem; border-top: 1px solid #e2e8f0; padding-top: 1.25rem; }
    .log-box h3 { margin: 0 0 0.75rem; font-size: 1rem; color: #334155; }
    .log-box ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.45rem; }
    .log-box li { font-size: 0.85rem; padding: 0.5rem 0.75rem; border-radius: 0.45rem; background: #f0fdf4; color: #166534; }
    .log-box li.log-err { background: #fef2f2; color: #991b1b; }
    .log-time { font-family: monospace; margin-right: 0.5rem; opacity: 0.8; }
  `]
})
export class RabbitAdminComponent {
  private rabbitService = inject(RabbitAdminService);

  queueName = '';
  queueDurable = true;
  queueDlx = '';
  queueDlqKey = '';

  exchangeName = '';
  exchangeType: ExchangeAdminRequest['type'] = 'direct';

  bindingQueue = '';
  bindingExchange = '';
  bindingRoutingKey = '';

  mensaje = signal('');
  esError = signal(false);
  cargando = signal(false);
  historial = signal<AdminLogEntry[]>([]);

  crearCola(): void {
    this.ejecutar('POST /queues', this.rabbitService.createQueue({
      name: this.queueName,
      durable: this.queueDurable,
      deadLetterExchange: this.queueDlx,
      deadLetterRoutingKey: this.queueDlqKey
    }));
  }

  eliminarCola(): void {
    this.ejecutar(`DELETE /queues/${this.queueName}`, this.rabbitService.deleteQueue(this.queueName));
  }

  crearExchange(): void {
    this.ejecutar('POST /exchanges', this.rabbitService.createExchange({
      name: this.exchangeName,
      type: this.exchangeType
    }));
  }

  eliminarExchange(): void {
    this.ejecutar(`DELETE /exchanges/${this.exchangeName}`, this.rabbitService.deleteExchange(this.exchangeName));
  }

  crearBinding(): void {
    this.ejecutar('POST /bindings', this.rabbitService.createBinding({
      queueName: this.bindingQueue,
      exchangeName: this.bindingExchange,
      routingKey: this.bindingRoutingKey
    }));
  }

  eliminarBinding(): void {
    this.ejecutar('DELETE /bindings', this.rabbitService.deleteBinding({
      queueName: this.bindingQueue,
      exchangeName: this.bindingExchange,
      routingKey: this.bindingRoutingKey
    }));
  }

  private ejecutar(op: string, obs: import('rxjs').Observable<Record<string, string>>): void {
    this.cargando.set(true);
    obs.subscribe({
      next: (res) => {
        const msg = res['mensaje'] || 'Operación ejecutada correctamente';
        this.notificar(op, msg, true);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        const msg = this.extraerError(err);
        this.notificar(op, msg, false);
        this.cargando.set(false);
      }
    });
  }

  private extraerError(err: HttpErrorResponse): string {
    const body = typeof err.error === 'string' ? this.tryParse(err.error) : err.error;
    if (body?.detalles && typeof body.detalles === 'object') {
      return Object.values(body.detalles).join(' | ');
    }
    if (body?.fieldErrors && typeof body.fieldErrors === 'object') {
      return Object.values(body.fieldErrors).join(' | ');
    }
    return body?.detalle || body?.error || body?.message || `Error HTTP ${err.status || 'de conexión'}`;
  }

  private tryParse(raw: string): any {
    try {
      return JSON.parse(raw);
    } catch {
      return { message: raw };
    }
  }

  private notificar(operacion: string, detalle: string, ok: boolean): void {
    this.mensaje.set(detalle);
    this.esError.set(!ok);
    const hora = new Date().toLocaleTimeString('es-CL', { hour12: false });
    this.historial.update((prev) => [{ hora, operacion, detalle, ok }, ...prev.slice(0, 9)]);
  }
}
