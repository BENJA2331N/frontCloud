import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ConsumerGroupDetail,
  ConsumerGroupSummary,
  KafkaAdminService,
  KafkaTopicSummary,
  TopicAdminRequest
} from '../services/kafka-admin.service';

@Component({
  selector: 'app-kafka-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="kafka-page">
      <div class="header-nav">
        <a routerLink="/inicio" class="back-link">← Volver al Inicio</a>
      </div>

      <div class="page-header">
        <div>
          <h1>Administración y Gobernanza de Apache Kafka</h1>
          <p class="subtitle">Gestión de tópicos, retención, cleanup policy e inspección de Consumer Groups vía BFF → ms-pedidos360-kafka-admin</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn-secondary" (click)="cargarTodo()" [disabled]="cargando()">↻ Refrescar</button>
          <span class="role-badge">🛡️ Solo ADMIN (JWT)</span>
        </div>
      </div>

      <div *ngIf="mensaje()" class="banner" [class.banner-error]="esError()">
        {{ mensaje() }}
      </div>

      <div class="cards-grid">
        <!-- CREAR TÓPICO -->
        <section class="admin-card">
          <h2>📡 Crear Tópico</h2>
          <p class="card-desc">Define nombre, particiones, factor de replicación, retención y política de limpieza.</p>

          <div class="field">
            <label>Nombre del tópico *</label>
            <input [(ngModel)]="newName" placeholder="Ej. pedidos360.pagos.eventos">
          </div>
          <div class="row-2">
            <div class="field">
              <label>Particiones *</label>
              <input type="number" min="1" max="64" [(ngModel)]="newPartitions">
            </div>
            <div class="field">
              <label>Réplicas *</label>
              <input type="number" min="1" max="10" [(ngModel)]="newReplicas">
            </div>
          </div>
          <div class="field">
            <label>Retención (ms) *</label>
            <input type="number" min="1000" [(ngModel)]="newRetentionMs">
          </div>
          <div class="field">
            <label>Cleanup Policy *</label>
            <select [(ngModel)]="newCleanupPolicy">
              <option value="delete">delete</option>
              <option value="compact">compact</option>
              <option value="compact,delete">compact,delete</option>
            </select>
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" (click)="crearTopico()" [disabled]="cargando()">+ Crear Tópico</button>
          </div>
        </section>

        <!-- ACTUALIZAR GOBERNANZA DE TÓPICO -->
        <section class="admin-card">
          <h2>⚙️ Ajustar Parámetros de Tópico</h2>
          <p class="card-desc">Actualiza <code>retention.ms</code>, <code>cleanup.policy</code> o incrementa particiones en caliente.</p>

          <div class="field">
            <label>Tópico objetivo *</label>
            <input [(ngModel)]="editTopicName" placeholder="Ej. pedidos360.ordenes.eventos">
          </div>
          <div class="field">
            <label>Nueva Retención (ms)</label>
            <input type="number" min="1000" [(ngModel)]="editRetentionMs">
          </div>
          <div class="field">
            <label>Nueva Cleanup Policy</label>
            <select [(ngModel)]="editCleanupPolicy">
              <option value="delete">delete</option>
              <option value="compact">compact</option>
              <option value="compact,delete">compact,delete</option>
            </select>
          </div>
          <div class="field">
            <label>Aumentar particiones a (opcional)</label>
            <input type="number" min="1" max="64" [(ngModel)]="editPartitions" placeholder="Ej. 6">
          </div>

          <div class="btn-row">
            <button type="button" class="btn-primary" (click)="actualizarConfig()" [disabled]="cargando()">Guardar Configuración</button>
          </div>
        </section>
      </div>

      <!-- TABLA DE TÓPICOS -->
      <section class="panel-section">
        <h2>📋 Tópicos Activos en el Clúster ({{ topics().length }})</h2>
        <div class="table-wrap" *ngIf="topics().length > 0; else sinTopicos">
          <table>
            <thead>
              <tr>
                <th>Tópico</th>
                <th>Particiones</th>
                <th>Réplicas</th>
                <th>retention.ms</th>
                <th>cleanup.policy</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of topics()">
                <td><code>{{ t.name }}</code></td>
                <td>{{ t.partitions }}</td>
                <td>{{ t.replicationFactor }}</td>
                <td>{{ t.retentionMs || '-' }}</td>
                <td><span class="chip">{{ t.cleanupPolicy || 'delete' }}</span></td>
                <td class="actions-td">
                  <button type="button" class="btn-mini" (click)="seleccionarParaEditar(t)">Editar</button>
                  <button type="button" class="btn-mini btn-mini-danger" (click)="eliminarTopico(t.name)">Eliminar</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #sinTopicos>
          <p class="empty-msg">No se encontraron tópicos o el broker Kafka aún no responde.</p>
        </ng-template>
      </section>

      <!-- CONSUMER GROUPS -->
      <section class="panel-section">
        <h2>👥 Consumer Groups ({{ groups().length }})</h2>
        <div class="table-wrap" *ngIf="groups().length > 0; else sinGrupos">
          <table>
            <thead>
              <tr>
                <th>Group ID</th>
                <th>Estado</th>
                <th>Inspección</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let g of groups()">
                <td><code>{{ g.groupId }}</code></td>
                <td><span class="chip">{{ g.state }}</span></td>
                <td>
                  <button type="button" class="btn-mini" (click)="inspeccionarGrupo(g.groupId)">Ver Offsets y Lag</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ng-template #sinGrupos>
          <p class="empty-msg">Sin Consumer Groups activos por el momento.</p>
        </ng-template>

        <div *ngIf="selectedGroup() as detail" class="group-detail">
          <div class="detail-header">
            <h3>Detalle de Grupo: <code>{{ detail.groupId }}</code></h3>
            <span>Estado: <strong>{{ detail.state }}</strong> | Miembros: <strong>{{ detail.membersCount }}</strong> | Lag Total: <strong>{{ detail.totalLag }}</strong></span>
          </div>

          <div class="table-wrap" *ngIf="detail.offsets.length > 0">
            <table>
              <thead>
                <tr>
                  <th>Tópico</th>
                  <th>Partición</th>
                  <th>Offset Actual</th>
                  <th>Fin de Log</th>
                  <th>Lag</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let o of detail.offsets">
                  <td><code>{{ o.topic }}</code></td>
                  <td>{{ o.partition }}</td>
                  <td>{{ o.currentOffset }}</td>
                  <td>{{ o.logEndOffset }}</td>
                  <td><strong>{{ o.lag }}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .kafka-page { max-width: 1120px; margin: 2rem auto; padding: 2rem; background: #fff; border: 1px solid #e2e8f0; border-radius: 1rem; color: #1e293b; }
    .header-nav { margin-bottom: 1rem; }
    .back-link { color: #64748b; text-decoration: none; font-size: 0.9rem; font-weight: 500; }
    .page-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 1.25rem; margin-bottom: 1.5rem; }
    .header-actions { display: flex; align-items: center; gap: 0.75rem; }
    h1 { margin: 0; font-size: 1.65rem; color: #0f172a; }
    .subtitle { margin: 0.3rem 0 0; color: #64748b; font-size: 0.9rem; }
    .role-badge { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 0.4rem 0.9rem; border-radius: 2rem; font-size: 0.8rem; font-weight: 700; }
    .banner { padding: 0.85rem 1.1rem; border-radius: 0.6rem; margin-bottom: 1.5rem; background: #ecfdf5; color: #065f46; border: 1px solid #10b981; font-weight: 500; }
    .banner-error { background: #fef2f2; color: #991b1b; border-color: #ef4444; }
    .cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 1.25rem; }
    .admin-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 0.85rem; padding: 1.35rem; display: flex; flex-direction: column; gap: 0.8rem; }
    .admin-card h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
    .card-desc { margin: 0; font-size: 0.83rem; color: #64748b; }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .field { display: flex; flex-direction: column; gap: 0.3rem; }
    .field label { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #475569; }
    .field input, .field select { background: #fff; border: 1px solid #cbd5e1; border-radius: 0.5rem; padding: 0.55rem 0.75rem; font-size: 0.9rem; color: #0f172a; }
    .btn-row { display: flex; gap: 0.6rem; margin-top: auto; padding-top: 0.5rem; }
    .btn-primary { flex: 1; padding: 0.65rem 0.9rem; border-radius: 0.5rem; border: none; background: #2563eb; color: #fff; font-weight: 600; cursor: pointer; }
    .btn-secondary { padding: 0.45rem 0.85rem; border-radius: 0.5rem; border: 1px solid #cbd5e1; background: #f8fafc; color: #1e293b; font-weight: 600; cursor: pointer; }
    .panel-section { margin-top: 2rem; border-top: 1px solid #e2e8f0; padding-top: 1.25rem; }
    .panel-section h2 { margin: 0 0 0.9rem; font-size: 1.2rem; color: #0f172a; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    th, td { text-align: left; padding: 0.65rem 0.75rem; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; font-size: 0.75rem; text-transform: uppercase; color: #475569; }
    .chip { background: #e0f2fe; color: #0369a1; padding: 0.2rem 0.55rem; border-radius: 1rem; font-size: 0.78rem; font-weight: 600; }
    .actions-td { display: flex; gap: 0.4rem; }
    .btn-mini { padding: 0.32rem 0.65rem; border-radius: 0.4rem; border: 1px solid #cbd5e1; background: #fff; color: #1e293b; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    .btn-mini-danger { background: #fee2e2; color: #b91c1c; border-color: #fecaca; }
    .empty-msg { color: #64748b; font-size: 0.9rem; }
    .group-detail { margin-top: 1.25rem; padding: 1rem; border-radius: 0.75rem; background: #f8fafc; border: 1px solid #cbd5e1; }
    .detail-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
    .detail-header h3 { margin: 0; font-size: 1rem; }
  `]
})
export class KafkaAdminComponent implements OnInit {
  private kafkaService = inject(KafkaAdminService);

  newName = '';
  newPartitions = 3;
  newReplicas = 1;
  newRetentionMs = 604800000;
  newCleanupPolicy: TopicAdminRequest['cleanupPolicy'] = 'delete';

  editTopicName = 'pedidos360.ordenes.eventos';
  editRetentionMs: number | null = 604800000;
  editCleanupPolicy: 'delete' | 'compact' | 'compact,delete' = 'delete';
  editPartitions: number | null = null;

  topics = signal<KafkaTopicSummary[]>([]);
  groups = signal<ConsumerGroupSummary[]>([]);
  selectedGroup = signal<ConsumerGroupDetail | null>(null);
  mensaje = signal('');
  esError = signal(false);
  cargando = signal(false);

  ngOnInit(): void {
    this.cargarTodo();
  }

  cargarTodo(): void {
    this.cargando.set(true);
    this.kafkaService.listTopics(false).subscribe({
      next: (list) => {
        this.topics.set(list);
        this.cargando.set(false);
      },
      error: (err) => {
        this.mostrarMensaje(this.extraerError(err), true);
        this.cargando.set(false);
      }
    });

    this.kafkaService.listConsumerGroups().subscribe({
      next: (g) => this.groups.set(g),
      error: () => {}
    });
  }

  crearTopico(): void {
    this.cargando.set(true);
    this.kafkaService.createTopic({
      name: this.newName,
      partitions: this.newPartitions,
      replicationFactor: this.newReplicas,
      retentionMs: this.newRetentionMs,
      cleanupPolicy: this.newCleanupPolicy
    }).subscribe({
      next: (res) => {
        this.mostrarMensaje(String(res['mensaje'] || 'Tópico creado correctamente'), false);
        this.newName = '';
        this.cargarTodo();
      },
      error: (err) => {
        this.mostrarMensaje(this.extraerError(err), true);
        this.cargando.set(false);
      }
    });
  }

  seleccionarParaEditar(t: KafkaTopicSummary): void {
    this.editTopicName = t.name;
    this.editRetentionMs = t.retentionMs ? Number(t.retentionMs) : 604800000;
    if (t.cleanupPolicy === 'compact' || t.cleanupPolicy === 'compact,delete' || t.cleanupPolicy === 'delete') {
      this.editCleanupPolicy = t.cleanupPolicy;
    }
    this.editPartitions = null;
  }

  actualizarConfig(): void {
    this.cargando.set(true);
    this.kafkaService.updateTopicConfig(this.editTopicName, {
      retentionMs: this.editRetentionMs ?? undefined,
      cleanupPolicy: this.editCleanupPolicy,
      partitions: this.editPartitions ?? undefined
    }).subscribe({
      next: (res) => {
        this.mostrarMensaje(String(res['mensaje'] || 'Configuración actualizada'), false);
        this.cargarTodo();
      },
      error: (err) => {
        this.mostrarMensaje(this.extraerError(err), true);
        this.cargando.set(false);
      }
    });
  }

  eliminarTopico(name: string): void {
    this.cargando.set(true);
    this.kafkaService.deleteTopic(name).subscribe({
      next: (res) => {
        this.mostrarMensaje(res['mensaje'] || `Tópico ${name} eliminado`, false);
        this.cargarTodo();
      },
      error: (err) => {
        this.mostrarMensaje(this.extraerError(err), true);
        this.cargando.set(false);
      }
    });
  }

  inspeccionarGrupo(groupId: string): void {
    this.cargando.set(true);
    this.kafkaService.inspectConsumerGroup(groupId).subscribe({
      next: (detail) => {
        this.selectedGroup.set(detail);
        this.cargando.set(false);
      },
      error: (err) => {
        this.mostrarMensaje(this.extraerError(err), true);
        this.cargando.set(false);
      }
    });
  }

  private mostrarMensaje(texto: string, error: boolean): void {
    this.mensaje.set(texto);
    this.esError.set(error);
  }

  private extraerError(err: HttpErrorResponse): string {
    const body = err.error;
    if (body?.detalles && typeof body.detalles === 'object') {
      return Object.values(body.detalles).join(' | ');
    }
    if (body?.fieldErrors && typeof body.fieldErrors === 'object') {
      return Object.values(body.fieldErrors).join(' | ');
    }
    return body?.detalle || body?.error || body?.message || `Error HTTP ${err.status || 'de conexión'}`;
  }
}
