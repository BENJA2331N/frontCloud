import { MsalInterceptorConfiguration, ProtectedResourceScopes } from '@azure/msal-angular';
import { InteractionType } from '@azure/msal-browser';
import { environment } from '../environments/environment';

export function msalInterceptorConfigFactory(): MsalInterceptorConfiguration {
  const catalogResources: Array<string | ProtectedResourceScopes> = [
    {
      httpMethod: 'GET',
      scopes: null
    },
    {
      httpMethod: 'POST',
      scopes: environment.azure.protectedResourceScopes
    },
    {
      httpMethod: 'PUT',
      scopes: environment.azure.protectedResourceScopes
    },
    {
      httpMethod: 'PATCH',
      scopes: environment.azure.protectedResourceScopes
    },
    {
      httpMethod: 'DELETE',
      scopes: environment.azure.protectedResourceScopes
    }
  ];

  const base = environment.apiBaseUrl || '';
  const protectedResourceMap = new Map<string, Array<string | ProtectedResourceScopes> | null>([
    [`${base}/api/orders`, environment.azure.protectedResourceScopes],
    [`${base}/api/orders/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/orders/*/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/catalog/products`, catalogResources],
    [`${base}/api/catalog/products/*`, catalogResources],
    [`${base}/api/catalog`, catalogResources],
    [`${base}/api/catalog/*`, catalogResources],
    [`${base}/api/rabbit-admin`, environment.azure.protectedResourceScopes],
    [`${base}/api/rabbit-admin/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/rabbit-admin/*/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/kafka-admin`, environment.azure.protectedResourceScopes],
    [`${base}/api/kafka-admin/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/kafka-admin/*/*`, environment.azure.protectedResourceScopes],
    [`${base}/api/kafka-admin/*/*/*`, environment.azure.protectedResourceScopes]
  ]);

  return {
    interactionType: InteractionType.Redirect,
    protectedResourceMap
  };
}
