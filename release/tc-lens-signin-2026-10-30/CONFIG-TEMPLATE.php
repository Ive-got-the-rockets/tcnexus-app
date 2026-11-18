<?php
// TEMPLATE ONLY. Not loaded automatically. Put real credentials privately in wp-config.php.
// Callback is the SPA route on this frontend origin, no reverse proxy is required.
// Enable only after Arun registers https://dev.tcnexus.tv/tc-auth/callback.
define( 'TCNEXUS_TC_OIDC_ENABLED', false );
define( 'TCNEXUS_TC_OIDC_CLIENT_SECRET', '' );
define( 'TCNEXUS_TC_OIDC_FRONTEND_ORIGIN', 'https://dev.tcnexus.tv' );
