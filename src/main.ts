import { RecordId, Surreal } from "surrealdb";
import { SurrealDBCacheHandlerOptions } from './types.js';

type CacheRecord = {
    value: any;
    tags: string[];
    lastModified: number;
};

/**
 * A cache handler that uses SurrealDB as the backend.
 */
export default class NextJSSurrealDBCache {

    private db: Surreal;

    private tableName: string;
    private lastConnectionAttempt = 0;
    private hasConnected = false;
    private isConnected = false;


    constructor(private readonly options: SurrealDBCacheHandlerOptions) {

        this.db = options.surreal ?? new Surreal();

        this.db.emitter.subscribe('error', options.logger?.error);

        // Re-connect
        this.db.emitter.subscribe("disconnected", () => {
            this.isConnected = false;
            this._reconnect();
        });

        this.tableName = options.tableName ?? 'next_cache';

        this._connect()
            .then(() => {
                this._buildCacheSchema();
                this.hasConnected = true;
                options.logger?.info("SurrealDBCacheHandler connected to database.");
            }).catch(err => {
                console.error("Failed to connect SurrealDBCacheHandler to database!\n" + err.message + '\n' + err.stack);
            });

        if (this.options.autoSweepExpired) {
            const intervalMs = this.options.autoSweepIntervalMs ?? 10 * 60 * 1000;
            setInterval(() => {
                this.db.query(
                    `DELETE type::table($table) WHERE expires < time::now()`,
                    { table: this.tableName }
                ).then(() => {
                    options.logger?.info(`SurrealDBCacheHandler: Swept expired entries from table ${this.tableName}`);
                }).catch(err => {
                    options.logger?.error(`SurrealDBCacheHandler: Failed to sweep expired entries: ${err.message}`);
                });
            }, intervalMs);
        }
    }


    /**
     * Perform the initial connection to the database. This also sets the scope of our connection.
     */
    private async _connect() {
        await this.db.connect(this.options.url, this.options.connectionOpts);
        if (this.options.signinOpts) {
            await this.db.signin(this.options.signinOpts);
        }

        if (this.options.useOpts) {
            await this.db.use(this.options.useOpts);
        }

        this.isConnected = true;
        this.hasConnected = true;
    }

    /**
     * Reconnect to the database if our connection drops. This uses a connection
     * throttling technique to prevent connection storming.
     */
    private async _reconnect() {
        if (this.isConnected) return;

        // If this last tried to connect under 5 seconds ago, abort.
        // This prevents overloading the network with connection attempts.
        if (Date.now() - this.lastConnectionAttempt < 5000) {
            if (this.hasConnected) {
                console.error("The connection to SurrealDB appears to have dropped.");
            }
            else {
                console.error("Cannot reconnect to SurrealDB.");
            }
            return;
        }

        this.lastConnectionAttempt = Date.now();
        await this.db.connect(this.options.url, this.options.connectionOpts)
            .then(() => {
                this.isConnected = true;
            });

        if (this.options.signinOpts) {
            await this.db.signin(this.options.signinOpts);
        }
        if (this.options.useOpts) {
            await this.db.use(this.options.useOpts);
        }
    }

    /**
     * Check the connection state and attempt to reconnect before continuing
     * This ensures that sessions shouldn't observe disruptions in edge cases
     * where the connection gets lost and we didn't reconnect by now.
     */
    private async _checkConnectionAndReconnect() {
        if (!this.isConnected) {
            if (this.hasConnected) {
                // The connection has dropped once and we just need to reconnect.
                await this._reconnect();
            }
            else {
                // In the case where the initial connection
                // fails and is resolved after startup.
                await this._connect();
            }
        }
    }

    private async _buildCacheSchema() {
        await this.db.query(
            `DEFINE TABLE OVERWRITE type::table($table) SCHEMALESS TYPE NORMAL COMMENT 'Cache table for NextJS cache handler'`,
            { table: this.tableName }
        );
        await this.db.query(
            `DEFINE FIELD OVERWRITE lastModified ON TABLE type::table($table) TYPE int`,
            { table: this.tableName }
        );
        await this.db.query(
            `DEFINE FIELD OVERWRITE tags ON TABLE type::table($table) TYPE array<string>`,
            { table: this.tableName }
        );
        await this.db.query(
            `DEFINE INDEX OVERWRITE tagsIndex ON TABLE type::table($table) COLUMNS tags`,
            { table: this.tableName }
        );
        await this.db.query(
            `DEFINE FIELD OVERWRITE value ON TABLE type::table($table)`,
            { table: this.tableName }
        );
    }

    /**
     * Get a cache entry
     */
    async get(key: string): Promise<any | null> {
        await this._checkConnectionAndReconnect();

        return this.db.select<CacheRecord>(new RecordId(this.tableName, key)).then((res) => {
            if (!res) {
                return null;
            }

            const record = res;

            // Check expiration
            const maxAgeMs = this.options.maxAgeMs;
            if (maxAgeMs) {
                const now = Date.now();
                if (record.lastModified + maxAgeMs < now) {
                    // Entry has expired
                    return null;
                }
            }

            return record.value;
        });
    }

    /**
     * Set a cache entry
     */
    async set(key: string, data, ctx?: { tags: string | string[] }) {
        await this._checkConnectionAndReconnect();

        return this.db.upsert(new RecordId(this.tableName, key), {
            value: data,
            tags: ctx?.tags ?? [],
            lastModified: Date.now()
        });
    }

    /**
     * Invalidate all cache entries that are associated with the specified tag(s).
     */
    async revalidateTag(tags: string | string[]) {
        if (!Array.isArray(tags)) {
            tags = [tags];
        }

        await this._checkConnectionAndReconnect();

        // Delete all cache entries that contain any of the specified tags
        this.db.query(
            `DELETE type::table($table) WHERE tags CONTAINS ANY $tags`,
            { table: this.options.tableName, tags }
        );
    }
}
