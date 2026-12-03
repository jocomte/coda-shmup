export type EnemyBulletJsonData = {
    width: number;
    height: number;
    color: string | number;
    speed: number;
    damage: number;
};

export type EnemyTypeData = {
    texture: string;
    tint?: string | number | null;
    scale?: number;
    health: number;
    movementSpeed: number;
    sinusoidAmplitude: number;
    sinusoidFrequency: number;
    spawnWeight: number;
    shootDelayMin: number;
    shootDelayMax: number;
    usesShootAnim?: boolean;
    bulletCount: number;
    spreadAngleDeg: number;
    bullet: EnemyBulletJsonData;
};

export type EnemiesConfigData = {
    spawnIntervalMs: number;
    maxActiveEnemies: number;
    enemies: {
        [key: string]: EnemyTypeData;
    };
};
