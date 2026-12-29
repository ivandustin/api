export const shardCount = 256;

export function shard(word: string) {
  let hash = 0;
  for (let index = 0; index < word.length; index++) {
    hash = (hash * 31 + word.charCodeAt(index)) % shardCount;
  }
  return hash;
}
