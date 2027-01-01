import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(24)
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  bio?: string;
}

export class SaveGameStateDto {
  @IsString()
  @MaxLength(64)
  worldId!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  x!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  y!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  z!: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-6.284)
  @Max(6.284)
  rotationY!: number;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1)
  masterVolume?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1)
  musicVolume?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1)
  soundEffectsVolume?: number;

  @IsOptional()
  @IsIn(["low", "medium", "high"])
  graphicsQuality?: string;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.25)
  @Max(3)
  mouseSensitivity?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.25)
  @Max(3)
  cameraSensitivity?: number;

  @IsOptional()
  @IsBoolean()
  invertY?: boolean;
}
