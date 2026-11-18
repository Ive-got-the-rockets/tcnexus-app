<?php
// CLI integration check using isolated drafts, removed in finally.
if ( 'cli' !== PHP_SAPI ) exit;
require '/var/www/html/wp-load.php';
$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
wp_set_current_user( $admins[0] );
$course_id = wp_insert_post( array( 'post_type' => 'tc_course', 'post_status' => 'draft', 'post_title' => 'Temporary LLM course save check' ) );
$lesson_id = wp_insert_post( array( 'post_type' => 'tc_lesson', 'post_status' => 'draft', 'post_title' => 'Temporary LLM lesson save check' ) );
update_post_meta( $lesson_id, '_tcnexus_course_id', $course_id );
class TcLensSaveRedirect extends RuntimeException {}
$redirect = function ( $url ) { throw new TcLensSaveRedirect( $url ); };
add_filter( 'wp_redirect', $redirect );
try {
	foreach ( array( '00:30', '00:00' ) as $start ) {
		$_POST = array(
			'action' => 'tcnexus_save_course', 'course_id' => $course_id,
			'tcnexus_course_builder_nonce' => wp_create_nonce( 'tcnexus_course_builder' ),
			'active_language' => 'en', 'active_level' => 'beginner', 'course_status' => 'draft',
			'levels' => array( 'beginner' => array( 'title' => 'Temporary course', 'course_types' => array( 'trading' ),
				'lessons' => array( 'existing' => array( $lesson_id => array( 'title' => 'Temporary lesson',
					'tc_lens_timeline' => array( array( 'id' => 'llm-save-check', 'messageType' => 'llm',
						'startTime' => $start, 'endTime' => '', 'llm' => array( 'question' => 'Explain this market move.', 'sceneContext' => 'Price rises.', 'learningLevel' => 'beginner' ) ) )
				) ) ) ) ),
		);
		try { TCNexus_Course_Builder::handle_save(); } catch ( TcLensSaveRedirect $e ) {
			if ( false === strpos( $e->getMessage(), 'saved=1' ) ) throw $e;
		}
		$saved = TCNexus_Course_Builder::get_lesson_tc_lens_timeline( $lesson_id );
		if ( 1 !== count( $saved ) || 'Explain this market move.' !== $saved[0]['llm']['question'] ) throw new RuntimeException( 'LLM did not survive course save at ' . $start );
	}
	$before = TCNexus_Course_Builder::get_lesson_tc_lens_timeline( $lesson_id );
	$_POST['levels']['beginner']['lessons']['existing'][ $lesson_id ]['tc_lens_timeline'][0]['startTime'] = '00:99';
	$die_handler = function () { return function ( $message ) { throw new RuntimeException( (string) $message, 400 ); }; };
	add_filter( 'wp_die_handler', $die_handler );
	$rejected = false;
	try { TCNexus_Course_Builder::handle_save(); } catch ( RuntimeException $e ) { $rejected = 400 === $e->getCode(); }
	finally { remove_filter( 'wp_die_handler', $die_handler ); }
	if ( ! $rejected || $before !== TCNexus_Course_Builder::get_lesson_tc_lens_timeline( $lesson_id ) ) throw new RuntimeException( 'Invalid submitted message must be rejected without deleting the saved message' );
	$empty = array( 'messageType' => 'llm', 'startTime' => '00:30', 'endTime' => '', 'llm' => array( 'question' => '' ) );
	if ( ! is_wp_error( TCNexus_Course_Builder::validate_tc_lens_submission( array( $empty ) ) ) ) throw new RuntimeException( 'Empty message must be rejected' );
	if ( in_array( '--fixture', $argv, true ) ) {
		require_once ABSPATH . 'wp-admin/includes/template.php';
		$_GET = array( 'course_id' => $course_id );
		ob_start(); TCNexus_Course_Builder::render(); $html = ob_get_clean();
		file_put_contents( __DIR__ . '/course-save-fixture.html', $html );
	}
	echo "LLM survives actual Save Course at 00:30 and 00:00.\n";
	echo "Invalid times and empty LLM content are rejected without changing saved messages.\n";
	echo 'Local max_input_vars: ' . ini_get( 'max_input_vars' ) . "\n";
} finally {
	remove_filter( 'wp_redirect', $redirect );
	wp_delete_post( $lesson_id, true );
	wp_delete_post( $course_id, true );
}
