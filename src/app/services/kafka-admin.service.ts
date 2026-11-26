import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface KafkaTopicSummary {
  name: string;
  internal: boolean;
  partitions: number;
  replicationFactor: number;
  retentionMs?: string;
  cleanupPolicy?: string;
}

export interface TopicAdminRequest {
  name: string;
  partitions: number;
  replicationFactor: number;
  retentionMs?: number;
  cleanupPolicy: 'delete' | 'compact' | 'compact,delete';
}

export interface TopicConfigUpdateRequest {
  retentionMs?: number;
  cleanupPolicy?: 'delete' | 'compact' | 'compact,delete';
  partitions?: number;
}

export interface ConsumerGroupSummary {
  groupId: string;
  state: string;
  simpleConsumerGroup: boolean;
}

export interface ConsumerGroupDetail {
  groupId: string;
  state: string;
  coordinator: string;
  membersCount: number;
  totalLag: number;
  members: Array<{
    memberId: string;
    clientId: string;
    host: string;
    partitions: string[];
  }>;
  offsets: Array<{
    topic: string;
    partition: number;
    currentOffset: number;
    logEndOffset: number;
    lag: number;
  }>;
}

@Injectable({ providedIn: 'root' })
export class KafkaAdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiBaseUrl}/api/kafka-admin`;

  listTopics(includeInternal = false): Observable<KafkaTopicSummary[]> {
    const params = new HttpParams().set('includeInternal', String(includeInternal));
    return this.http.get<KafkaTopicSummary[]>(`${this.baseUrl}/topics`, { params });
  }

  createTopic(dto: TopicAdminRequest): Observable<Record<string, unknown>> {
    return this.http.post<Record<string, unknown>>(`${this.baseUrl}/topics`, dto);
  }

  updateTopicConfig(name: string, dto: TopicConfigUpdateRequest): Observable<Record<string, unknown>> {
    return this.http.patch<Record<string, unknown>>(
      `${this.baseUrl}/topics/${encodeURIComponent(name.trim())}/config`,
      dto
    );
  }

  deleteTopic(name: string): Observable<Record<string, string>> {
    return this.http.delete<Record<string, string>>(
      `${this.baseUrl}/topics/${encodeURIComponent(name.trim())}`
    );
  }

  listConsumerGroups(): Observable<ConsumerGroupSummary[]> {
    return this.http.get<ConsumerGroupSummary[]>(`${this.baseUrl}/consumer-groups`);
  }

  inspectConsumerGroup(groupId: string): Observable<ConsumerGroupDetail> {
    return this.http.get<ConsumerGroupDetail>(
      `${this.baseUrl}/consumer-groups/${encodeURIComponent(groupId.trim())}`
    );
  }
}
