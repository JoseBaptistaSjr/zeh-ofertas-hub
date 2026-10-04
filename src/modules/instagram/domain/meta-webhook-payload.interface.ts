/**
 * Evento de webhook da Meta (Instagram) para comentários.
 * Interface (e não classe) de propósito: o ValidationPipe global usa
 * `forbidNonWhitelisted`, e a Meta envia campos extras que uma classe com
 * decorators rejeitaria com 400. A autenticidade é garantida pela assinatura.
 */
export interface IMetaWebhookPayload {
  object?: string;
  entry?: IMetaWebhookEntry[];
}

export interface IMetaWebhookEntry {
  id?: string;
  time?: number;
  changes?: IMetaWebhookChange[];
}

export interface IMetaWebhookChange {
  field?: string;
  value?: IMetaCommentValue;
}

export interface IMetaCommentValue {
  id?: string;
  text?: string;
  media?: { id?: string; media_product_type?: string };
  from?: { id?: string; username?: string };
}
