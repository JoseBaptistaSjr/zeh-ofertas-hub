import { Controller, Get, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { Public } from '../../shared/decorators/public.decorator';
import type { Response } from 'express';

@ApiTags('Deep Link')
@Public()
@Controller('app')
export class DeepLinkController {
  constructor(private readonly config: ConfigService) {}

  @ApiOperation({
    summary: 'Redirect para abrir oferta no app mobile (Instagram Stories)',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'ID da oferta',
  })
  @Get('offer/:id')
  redirectToApp(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): void {
    // O id já é um UUID validado; mesmo assim os valores entram no HTML/JS
    // serializados, nunca concatenados crus.
    const appScheme = `zehofertasapp://offer/${id}`;
    const appUrl = this.config.get<string>('APP_URL', 'http://localhost:3000');
    const webFallback = `${appUrl}/offers/${id}`;

    // Página HTML que tenta abrir o app, senão redireciona
    res.type('html').send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Ofertas do Zeh</title>
  <style>body{font-family:system-ui;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#6B21A8;color:#fff;text-align:center;padding:20px}a{color:#FACC15}</style>
</head>
<body>
  <div>
    <h2>🔥 Abrindo oferta...</h2>
    <p>Se o app não abrir, <a href="${encodeURI(webFallback)}">clique aqui</a></p>
  </div>
  <script>
    window.location.href = ${JSON.stringify(appScheme)};
    setTimeout(function() {
      window.location.href = ${JSON.stringify(webFallback)};
    }, 2000);
  </script>
</body>
</html>
    `);
  }
}
