import NextJSSurrealDBCache from './main.js';


const cache = new NextJSSurrealDBCache({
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
    maxAgeMs: 5 * 1000, // 1 minute
    logger: console
});


(async() => {
    await cache.set('test_key', { hello: 'world' });
    const value = await cache.get('test_key');
    console.log('Cached value:', value);


    setTimeout(async () => {
        const expiredValue = await cache.get('test_key');
        console.log('Expired value (should be null):', expiredValue);
    }, 10 * 1000);
})()
