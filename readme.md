# nextjs-cache-handler-surrealdb
> A NextJS compatible cache using SurrealDB as the backing database. 

Sample usage: 
```ts
import NextJSSurrealDBCache from 'nextjs-cache-handler-surrealdb';

module.exports = {
  cacheHandler: new NextJSSurrealDBCache({
        url: 'ws://localhost:8000/rpc',
        signinOpts: {
            username: 'root',
            password: 'root',
        },
        useOpts: {
            namespace: 'test',
            database: 'test'
        },
        tableName: 'next_cache_test',
        autoSweepExpired: true,
        autoSweepIntervalMs: 5 * 60 * 1000,
        maxAgeMs: 5 * 60 * 1000
    }),
    cacheMaxMemorySize: 0, // disable default in-memory caching
}

```
