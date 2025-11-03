import Surreal from 'surrealdb';
import type WebSocketStrategy from 'surrealdb';

export type SurrealDBCacheHandlerOptions = {
    /**
     * URL used to connect to SurrealDB
     * e.g. http://127.0.0.1:8000/rpc
     */
    url: string,
    /**
     * Table to use for storing the sessions
     * @default `next_cache`
     */
    tableName: string,

    /**
     * Options for the initial SurrealDB connection
    */
    connectionOpts?: Parameters<Surreal['connect']>[1];
    /**
    * Sign-in options
    */
    signinOpts?: Parameters<WebSocketStrategy['signin']>[0];


    /**
     * Maximum age in milliseconds for each cache entry.
     */
    maxAgeMs?: number;

    /**
     * Automatically sweep and remove expired entries periodically.
     * @default false
     */
    autoSweepExpired?: boolean;
    /**
     * Disable automatically creating the table schema.
     * This should be left enabled unless you have a specific reason to disable it.
     * @default false
     */
    disableSchemaBuild?: boolean;

    /**
     * Interval in milliseconds to sweep for expired entries.
     * @default 600000 (10 minutes)
     */
    autoSweepIntervalMs?: number;


    /**
     * Use options (Select namespace, database)
     * @optional
     */
    useOpts?: Parameters<WebSocketStrategy['use']>[0];
    /**
     * Optional surreal db instance override.
     */
    surreal?: Surreal,

    /**
     * Optional logger
     */
    logger?: {
        error: (any) => void,
        info: (any) => void,
        debug: (any) => void,
    };
}
