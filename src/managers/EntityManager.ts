import { GameObjects, Plugins, Physics, Scene } from "phaser";
import Health from "../components/Health.ts";
import Bullet from "../entities/Bullet.ts";
import Enemy from "../entities/Enemy.ts";
import Player from "../entities/Player.ts";
import type { EnemiesConfigData, EnemyTypeData } from "../gameData/EnemiesData.ts";
import GroupUtils from "../utils/GroupUtils.ts";
import GameConstants from "../GameConstants.ts";
import RegistryConstants from "../RegistryConstants.ts";

export default class EntityManager extends Plugins.ScenePlugin {
    public static readonly PLUGIN_KEY: string = 'EntityManager';
    public static readonly MAPPING_NAME: string = 'entityManager';

    private static readonly PLAYER_BULLET_POOL_SIZE: number = 64;
    private static readonly ENEMY_BULLET_POOL_SIZE: number = 512;
    private static readonly DEFAULT_SPAWN_INTERVAL_MS: number = 1500;
    private static readonly DEFAULT_MAX_ACTIVE_ENEMIES: number = 5;
    private static readonly SPAWN_MARGIN_X: number = 64;

    private _player: Player;
    private _playerBullets: Physics.Arcade.Group;
    private _enemies: Physics.Arcade.Group;
    private _enemyBullets: Physics.Arcade.Group;
    private _enemiesConfig?: EnemiesConfigData;

    constructor(scene: Scene, pluginManager: Plugins.PluginManager) {
        super(scene, pluginManager, EntityManager.PLUGIN_KEY);
    }

    private createBulletGroupConfig(maxSize: number): Phaser.Types.GameObjects.Group.GroupConfig {
        return {
            classType: Bullet,
            maxSize,
            runChildUpdate: true,
            createCallback: (bullet: GameObjects.GameObject) => {
                (bullet as Bullet).init();
            }
        };
    }

    public initAndSpawnPlayer(): Player {
        this._playerBullets = this.scene!.physics.add.group(
            this.createBulletGroupConfig(EntityManager.PLAYER_BULLET_POOL_SIZE)
        );
        GroupUtils.populate(EntityManager.PLAYER_BULLET_POOL_SIZE, this._playerBullets);

        this._player = new Player(this.scene!, this.scene!.cameras.main.centerX, this.scene!.cameras.main.height - 128);
        this._player.init(this._playerBullets);

        this.game!.events.emit(GameConstants.Events.PLAYER_SPAWNED_EVENT, this._player);

        return this._player;
    }

    public initEnemies(): Physics.Arcade.Group {
        this._enemiesConfig = this.scene!.cache.json.get(GameConstants.DataKeys.ENEMIES) as EnemiesConfigData | undefined;

        this._enemyBullets = this.scene!.physics.add.group(
            this.createBulletGroupConfig(EntityManager.ENEMY_BULLET_POOL_SIZE)
        );
        GroupUtils.populate(EntityManager.ENEMY_BULLET_POOL_SIZE, this._enemyBullets);

        this._enemies = this.scene!.physics.add.group({
            classType: Enemy,
            defaultKey: GameConstants.TextureKeys.SPRITES_ATLAS,
            defaultFrame: GameConstants.TextureKeys.DEFAULT_ENEMY_FRAME,
            createCallback: (enemy) => {
                (enemy as Enemy).init(this._enemyBullets);
            }
        });

        const spawnDelay = Math.max(
            100,
            this._enemiesConfig?.spawnIntervalMs ?? EntityManager.DEFAULT_SPAWN_INTERVAL_MS
        );

        // Spawn enemies indefinitely according to JSON interval
        this.scene!.time.addEvent({
            delay: spawnDelay,
            callback: this.spawnEnemy,
            callbackScope: this,
            loop: true
        });

        return this._enemies;
    }

    public initGroupCollisions() {
        this.scene!.physics.add.overlap(this._playerBullets, this._enemies, (bullet, enemy) => {
            this.scene!.registry.inc(RegistryConstants.Keys.PLAYER_SCORE);

            (bullet as Bullet).disable();
            (enemy as Enemy).getComponent(Health)?.damage((bullet as Bullet).damage);
        });

        this.scene!.physics.add.overlap(this._player, this._enemyBullets, (player, bullet) => {
            (bullet as Bullet).disable();
            (player as Player).getComponent(Health)?.damage((bullet as Bullet).damage);

            this.scene?.cameras.main.shake(100, 0.01);
        });

        this.scene!.physics.add.overlap(this._player, this._enemies, (player, enemy) => {
            this.scene!.registry.inc(RegistryConstants.Keys.PLAYER_SCORE);

            const enemyHealth = (enemy as Enemy).getComponent(Health);
            enemyHealth?.damage(enemyHealth?.max);

            const playerHealth = (player as Player).getComponent(Health);
            playerHealth?.damage(1);

            this.scene?.cameras.main.shake(100, 0.03);
        });
    }

    private pickEnemyType(): EnemyTypeData | undefined {
        const entries = Object.values(this._enemiesConfig?.enemies ?? {})
            .filter(entry => entry.spawnWeight > 0);

        if (entries.length === 0) {
            return undefined;
        }

        const totalWeight = entries.reduce((sum, entry) => sum + entry.spawnWeight, 0);
        let roll = Math.random() * totalWeight;

        for (const entry of entries) {
            roll -= entry.spawnWeight;
            if (roll <= 0) {
                return entry;
            }
        }

        return entries[0];
    }

    private spawnEnemy() {
        const maxActive = this._enemiesConfig?.maxActiveEnemies ?? EntityManager.DEFAULT_MAX_ACTIVE_ENEMIES;
        if (this._enemies.countActive(true) >= maxActive) {
            return;
        }

        const enemyData = this.pickEnemyType();
        if (this._enemiesConfig && !enemyData) {
            return;
        }

        const enemy = this._enemies.get() as Enemy;
        if (!enemy) {
            return;
        }

        const spawnX = Phaser.Math.Between(
            EntityManager.SPAWN_MARGIN_X,
            this.scene!.cameras.main.width - EntityManager.SPAWN_MARGIN_X
        );
        enemy.enable(spawnX, 0, enemyData);

        this.game!.events.emit(GameConstants.Events.ENEMY_SPAWNED_EVENT, enemy);
    }
}
