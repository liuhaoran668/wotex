import type { JSONContent } from "@tiptap/core";

export type DocumentContent = JSONContent;

export interface Chapter {
  id: string;
  title: string;
  content: DocumentContent;
}

export interface GlobalConfig {
  title: string;
  author: string;
  university: string;
}

export interface Document {
  template_id: string;
  global_config: GlobalConfig;
  chapters: Chapter[];
}

export interface LlmConfig {
  url: string;
  apiKey: string;
  modelName: string;
}
