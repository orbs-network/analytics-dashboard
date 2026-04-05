import { Client } from "@elastic/elasticsearch";

let client: Client | null = null;

export function getESClient(): Client {
  if (!client) {
    client = new Client({
      node: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
    });
  }
  return client;
}

export const ES_INDEX = process.env.ELASTICSEARCH_INDEX || "orbs-ever-twap-chain-events*";
