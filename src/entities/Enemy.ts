import type { BulletData } from '../gameData/BulletData.ts';
import type { EnemyTypeData } from '../gameData/EnemiesData.ts';
import GameConstants from '../GameConstants.ts';
import Entity from './Entity.ts';
import Health from "../components/Health.ts";
import Movement from "../components/Movement.ts";
import Weapon from "../components/Weapon.ts";

function parseColor(value: string | number | null | undefined): number | null {
    if (value === null || value === undefined) {
        return null;
    }
    if (typeof value === 'number') {
        return value;
    }
    const normalized = value.startsWith('#') ? `0x${value.slice(1)}` : value;
    const parsed = Number(normalized);
    return Number.isNaN(parsed) ? null : parsed;
}

export default class Enemy extends Entity {
    private static readonly HIT_FLASH_MS: number = 50;
    private static readonly HIT_SPEED_MULTIPLIER: number = 0.5;
    private static readonly UFO_SHOOT_ANIM_KEY: string = 'ufoShoot';
    private static readonly DEFAULT_BULLET_COLOR: number = 0xf25f5c;
    private static readonly DEFAULT_BULLET_DATA: BulletData = {
        width: 12,
        height: 12,
        color: Enemy.DEFAULT_BULLET_COLOR,
        speed: 512,
        damage: 1,
    };

    private _enemyData?: EnemyTypeData;
    private _baseTint: number | null = null;
    private _isHitFlashing: boolean = false;
    private _elapsedTime: number = 0;
    private _shootTimerConfig: Phaser.Types.Time.TimerEventConfig;
    private _shootTimer: Phaser.Time.TimerEvent;

    public init(bulletsGroup: Phaser.Physics.Arcade.Group) {
        this.addComponent(new Health(1, this));
        this.addComponent(new Movement(0.2));
        this.addComponent(new Weapon(bulletsGroup, Enemy.DEFAULT_BULLET_DATA));

        // Listen once per enemy, not on every enable(): pooled enemies are reused many times
        const health = this.getComponent(Health);
        health?.on(Health.CHANGE_EVENT, () => {
            this._isHitFlashing = true;
            this.setTintFill(0xffffff);

            if (health.current === 0) {
                this.disableBody();
            }

            this.scene.time.delayedCall(Enemy.HIT_FLASH_MS, () => {
                this._isHitFlashing = false;
                this.applyBaseTint();

                if (health.current === 0) {
                    this.disable();
                }
            });
        });

        this.angle = 90;

        this._shootTimerConfig = {
            delay: Phaser.Math.Between(2000, 3000),
            callback: this.shoot,
            callbackScope: this,
            loop: true
        };
        this._shootTimer = this.scene.time.addEvent(this._shootTimerConfig);
        this._shootTimer.paused = true;

        // Create animation when enemy is about to shoot in the global animation manager
        if (!this.scene.anims.exists(Enemy.UFO_SHOOT_ANIM_KEY)) {
            this.scene.anims.create({
                key: Enemy.UFO_SHOOT_ANIM_KEY,
                frames: [
                    { key: GameConstants.TextureKeys.SPRITES_ATLAS, frame: 'ufoRed' },
                    { key: GameConstants.TextureKeys.SPRITES_ATLAS, frame: 'ufoRed-shoot0' },
                    { key: GameConstants.TextureKeys.SPRITES_ATLAS, frame: 'ufoRed-shoot1' }
                ],
                frameRate: 4,
            });
        }
    }

    public enable(x: number, y: number, data?: EnemyTypeData) {
        this._enemyData = data;
        this._isHitFlashing = false;
        this._elapsedTime = 0;

        this.stop();
        this.removeAllListeners(Phaser.Animations.Events.ANIMATION_COMPLETE);

        const textureFrame = data?.texture ?? GameConstants.TextureKeys.DEFAULT_ENEMY_FRAME;
        const scale = data?.scale ?? 1;

        this.setTexture(GameConstants.TextureKeys.SPRITES_ATLAS, textureFrame);
        this.setScale(scale);
        this._baseTint = parseColor(data?.tint);
        this.applyBaseTint();

        this.enableBody(true, x, y - this.displayHeight, true, true);
        this.arcadeBody.setCircle(this.width / 2);

        // Restore health cleanly when reused from the pool without emitting events
        this.getComponent(Health)?.setMax(data?.health ?? 1, true);

        const movement = this.getComponent(Movement);
        movement?.setSpeed(data?.movementSpeed ?? 0.2);
        movement?.setSinusoid(data?.sinusoidAmplitude ?? 0, data?.sinusoidFrequency ?? 0);

        const weapon = this.getComponent(Weapon);
        weapon?.setBulletData({
            width: data?.bullet.width ?? Enemy.DEFAULT_BULLET_DATA.width,
            height: data?.bullet.height ?? Enemy.DEFAULT_BULLET_DATA.height,
            color: parseColor(data?.bullet.color) ?? Enemy.DEFAULT_BULLET_COLOR,
            speed: data?.bullet.speed ?? Enemy.DEFAULT_BULLET_DATA.speed,
            damage: data?.bullet.damage ?? Enemy.DEFAULT_BULLET_DATA.damage,
        });
        weapon?.setSpread(data?.bulletCount ?? 1, data?.spreadAngleDeg ?? 0);

        this._shootTimerConfig.delay = Phaser.Math.Between(
            data?.shootDelayMin ?? 2000,
            data?.shootDelayMax ?? 3000
        );
        this._shootTimer.reset(this._shootTimerConfig);
        this._shootTimer.paused = false;
    }

    public disable() {
        this.stop();
        this.removeAllListeners(Phaser.Animations.Events.ANIMATION_COMPLETE);

        this.disableBody(true, true);
        this._shootTimer.paused = true;
    }

    private applyBaseTint(): void {
        if (this._baseTint !== null) {
            this.setTint(this._baseTint);
        } else {
            this.clearTint();
        }
    }

    private fireWeapon(): void {
        this.getComponent(Weapon)?.shoot(this);
        this.scene.sound.play(GameConstants.AudioKeys.SFX_ENEMY_LASER);
    }

    private shoot() {
        if (!this.active) {
            return;
        }

        if (this._enemyData?.usesShootAnim !== false) {
            this.play(Enemy.UFO_SHOOT_ANIM_KEY);
            this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
                const baseFrame = this._enemyData?.texture ?? GameConstants.TextureKeys.DEFAULT_ENEMY_FRAME;
                this.setTexture(GameConstants.TextureKeys.SPRITES_ATLAS, baseFrame);
                this.applyBaseTint();
                this.fireWeapon();
            });
            return;
        }

        this.fireWeapon();
    }

    preUpdate(timeSinceLaunch: number, deltaTime: number) {
        super.preUpdate(timeSinceLaunch, deltaTime);

        // Recycle entities when leaving the bottom of the screen
        if (this.y > this.scene.cameras.main.height + this.displayHeight) {
            this.disable();
            return;
        }

        const effectiveDelta = this._isHitFlashing
            ? deltaTime * Enemy.HIT_SPEED_MULTIPLIER
            : deltaTime;
        this._elapsedTime += effectiveDelta;

        const movement = this.getComponent(Movement);
        movement?.moveVertically(this, effectiveDelta);
        movement?.moveSinusoidally(this, effectiveDelta, this._elapsedTime);

        // Keep sinusoidal motion within screen bounds
        this.x = Phaser.Math.Clamp(
            this.x,
            this.displayWidth / 2,
            this.scene.cameras.main.width - this.displayWidth / 2
        );
    }
}
