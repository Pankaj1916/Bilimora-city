import { IsInt, IsNumber, IsString, Max, MaxLength, Min } from "class-validator";

export class SavePlayerVehicleStateDto {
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

  @IsInt()
  @Min(0)
  @Max(100)
  health!: number;
}
