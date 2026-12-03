export default class GameConstants {
    public static readonly Events = Object.freeze({
        PLAYER_SPAWNED_EVENT: "playerSpawned",
        ENEMY_SPAWNED_EVENT: "enemySpawned",
    } as const);

    public static readonly SceneKeys = Object.freeze({
        HOME: "HomeScene",
        MAIN_GAME: "MainGameScene",
        MAIN_UI: "MainUIScene",
        GAME_OVER: "GameOverScene",
    } as const);

    public static readonly DataKeys = Object.freeze({
        PLAYER_SHIPS: "playerShips",
        ENEMIES: "enemies",
    } as const);

    public static readonly TextureKeys = Object.freeze({
        SPRITES_ATLAS: "sprites",
        DEFAULT_ENEMY_FRAME: "ufoRed",
    } as const);

    public static readonly AudioKeys = Object.freeze({
        SFX_ENEMY_LASER: "sfx_laser2",
    } as const);

    public static readonly MAX_SCORE_DIGITS: number = 6;
}
