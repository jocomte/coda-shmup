import Entity from "../entities/Entity.ts";
import IComponent from "./IComponent.ts";

export default class Movement implements IComponent {
    public enabled: boolean = true;

    private _speed: number = 0;
    private _sinusoidAmplitude: number = 0;
    private _sinusoidFrequency: number = 0;

    public constructor(speed?: number) {
        if (speed) {
            this._speed = speed;
        }
    }

    public setSpeed(speed: number) {
        this._speed = speed;
    }

    public setSinusoid(amplitude: number, frequency: number) {
        this._sinusoidAmplitude = amplitude;
        this._sinusoidFrequency = frequency;
    }

    public moveHorizontally(entity: Entity, deltaTime: number) {
        if (!this.enabled)
            return;

        entity.x += this._speed * deltaTime;
    }

    public moveVertically(entity: Entity, deltaTime: number) {
        if (!this.enabled)
            return;

        entity.y += this._speed * deltaTime;
    }

    public moveSinusoidally(entity: Entity, deltaTime: number, elapsedMs: number) {
        if (!this.enabled || this._sinusoidAmplitude === 0 || this._sinusoidFrequency === 0)
            return;

        entity.x += Math.sin(elapsedMs * this._sinusoidFrequency) * this._sinusoidAmplitude * deltaTime;
    }
}
