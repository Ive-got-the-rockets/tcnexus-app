<?php
if ( 'cli' !== PHP_SAPI ) exit;
require '/var/www/html/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/user.php';
function identity_check( $condition, $message ) { if ( ! $condition ) throw new RuntimeException( $message ); }
$anonymous = new WP_REST_Request( 'GET', '/tcnexus/v1/session' );
$anonymous->set_param( 'user_id', 1 );
identity_check( null === TCNexus_REST_API::session_status( $anonymous )->get_data()['user_id'], 'Unverified user ID must be ignored' );
$name = 'tc-lens-identity-test-' . wp_generate_password( 10, false, false );
$password = wp_generate_password( 24, true, true );
$user_id = wp_insert_user( array( 'user_login' => $name, 'user_email' => $name . '@example.invalid', 'user_pass' => $password, 'role' => 'subscriber' ) );
identity_check( ! is_wp_error( $user_id ), 'Isolated learner created' );
try {
	$token = wp_generate_password( 40, false, false );
	update_user_meta( $user_id, 'tcnexus_api_token', $token );
	TCNexus_Membership::set_user_tier( $user_id, 'paid' );
	$request = new WP_REST_Request( 'GET', '/tcnexus/v1/session' );
	$request->set_header( 'X-Tcnexus-Token', $token );
	$data = TCNexus_REST_API::session_status( $request )->get_data();
	identity_check( $data['user_id'] === $user_id && 'paid' === $data['viewer_tier'], 'Identity belongs to validated token and tier stays intact' );
	$request->set_header( 'X-Tcnexus-Token', 'invalid-test-token' );
	identity_check( null === TCNexus_REST_API::session_status( $request )->get_data()['user_id'], 'Invalid token cannot claim a learner' );
	$login = new WP_REST_Request( 'POST', '/tcnexus/v1/login' );
	$login->set_param( 'email', $name . '@example.invalid' ); $login->set_param( 'password', $password );
	$response = TCNexus_REST_API::login( $login );
	identity_check( ! is_wp_error( $response ) && $response->get_data()['user_id'] === $user_id, 'Login supplies verified user ID' );
	echo "Session identity, spoofed ID rejection, token validation, login and paid-tier preservation pass.\n";
} finally { wp_delete_user( $user_id ); }
