import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Protects routes that require a valid, non-expired access token.
 * Applied selectively per-route (not globally) because this API
 * intentionally mixes public and protected endpoints within the
 * same controllers (e.g. anyone can create a booking, but only
 * staff can manage services).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
