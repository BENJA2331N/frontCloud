import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface QueueAdminRequest {
  name: string;
  durable: boolean;
  deadLetterExchange?: string;
  deadLetterRoutingKey?: string;
}

export interface ExchangeAdminRequest {
  name: string;
  type: 'direct' | 'topic' | 'fanout';
}

export interface BindingAdminRequest {
  queueName: string;
  exchangeName: string;
  routingKey: string;
}

@Injectable({ providedIn: 'root' })
export class RabbitAdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/api/rabbit-admin`;

  createQueue(dto: QueueAdminRequest): Observable<Record<string, string>> {
    const payload: QueueAdminRequest = {
      name: dto.name,
      durable: dto.durable
    };
    if (dto.deadLetterExchange?.trim()) {
      payload.deadLetterExchange = dto.deadLetterExchange.trim();
    }
    if (dto.deadLetterRoutingKey?.trim()) {
      payload.deadLetterRoutingKey = dto.deadLetterRoutingKey.trim();
    }
    return this.http.post<Record<string, string>>(`${this.baseUrl}/queues`, payload);
  }

  deleteQueue(name: string): Observable<Record<string, string>> {
    return this.http.delete<Record<string, string>>(`${this.baseUrl}/queues/${encodeURIComponent(name.trim())}`);
  }

  createExchange(dto: ExchangeAdminRequest): Observable<Record<string, string>> {
    return this.http.post<Record<string, string>>(`${this.baseUrl}/exchanges`, dto);
  }

  deleteExchange(name: string): Observable<Record<string, string>> {
    return this.http.delete<Record<string, string>>(`${this.baseUrl}/exchanges/${encodeURIComponent(name.trim())}`);
  }

  createBinding(dto: BindingAdminRequest): Observable<Record<string, string>> {
    return this.http.post<Record<string, string>>(`${this.baseUrl}/bindings`, dto);
  }

  deleteBinding(dto: BindingAdminRequest): Observable<Record<string, string>> {
    const params = new HttpParams()
      .set('queueName', dto.queueName)
      .set('exchangeName', dto.exchangeName)
      .set('routingKey', dto.routingKey);
    return this.http.delete<Record<string, string>>(`${this.baseUrl}/bindings`, { params });
  }
}
