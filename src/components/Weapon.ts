import { Physics } from 'phaser';
import { BulletData } from "../gameData/BulletData.ts";
import Bullet from "../entities/Bullet.ts";
import Entity from "../entities/Entity.ts";
import IComponent from "./IComponent.ts";

export default class Weapon implements IComponent {
    private static readonly FULL_CIRCLE_DEG: number = 360;

    public enabled: boolean = true;

    private readonly _bullets: Physics.Arcade.Group;
    private _bulletData: BulletData;
    private _bulletCount: number = 1;
    private _spreadAngleDeg: number = 0;

    constructor(bullets: Physics.Arcade.Group, bulletData: BulletData) {
        if (!bullets) {
            console.error("Weapon 'bullets' group cannot be null or undefined");
        }

        this._bullets = bullets;
        this._bulletData = bulletData;
    }

    public setBulletData(bulletData: BulletData): void {
        this._bulletData = bulletData;
    }

    public setSpread(bulletCount: number, spreadAngleDeg: number): void {
        this._bulletCount = Math.max(1, Math.floor(bulletCount));
        this._spreadAngleDeg = Math.max(0, spreadAngleDeg);
    }

    public shoot(source: Entity) {
        if (!this.enabled || !this._bullets) {
            return;
        }

        if (this._bulletCount <= 1 || this._spreadAngleDeg <= 0) {
            this.spawnBullet(source, source.rotation);
            return;
        }

        const spreadRad = Phaser.Math.DegToRad(this._spreadAngleDeg);
        const isFullCircle = this._spreadAngleDeg >= Weapon.FULL_CIRCLE_DEG;
        const stepRad = isFullCircle
            ? spreadRad / this._bulletCount
            : spreadRad / (this._bulletCount - 1);
        const startAngle = isFullCircle
            ? source.rotation
            : source.rotation - spreadRad / 2;

        for (let i = 0; i < this._bulletCount; i++) {
            this.spawnBullet(source, startAngle + i * stepRad);
        }
    }

    private spawnBullet(source: Entity, angleRad: number): void {
        const bullet = this._bullets.get() as Bullet | null;
        if (!bullet) {
            return;
        }

        const dirX = Math.cos(angleRad);
        const dirY = Math.sin(angleRad);
        const spawnOffset = source.arcadeBody ? source.arcadeBody.radius : 0;

        bullet.enable(
            source.x + dirX * spawnOffset,
            source.y + dirY * spawnOffset,
            dirX * this._bulletData.speed,
            dirY * this._bulletData.speed,
            this._bulletData
        );
    }
}
