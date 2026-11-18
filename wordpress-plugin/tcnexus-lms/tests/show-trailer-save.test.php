<?php
// CLI integration check. The temporary show is removed even if saving fails.
if ('cli' !== PHP_SAPI) exit;
require '/var/www/html/wp-load.php';
$admins = get_users(array('role'=>'administrator','number'=>1,'fields'=>'ID'));
wp_set_current_user($admins[0]);
$id = wp_insert_post(array('post_type'=>'tc_show','post_status'=>'draft','post_title'=>'Temporary show trailer save check'));
class ShowTrailerSaveRedirect extends RuntimeException {}
$redirect = function($url) { throw new ShowTrailerSaveRedirect($url); };
add_filter('wp_redirect',$redirect);
try {
 $_GET=array('page'=>'tcnexus-show-builder');
 $_POST=array('builder_mode'=>'show','action'=>'tcnexus_save_show','course_id'=>$id,
  'tcnexus_course_builder_nonce'=>wp_create_nonce('tcnexus_course_builder'),
  'active_language'=>'en','active_level'=>'season-1','active_tab'=>'links','course_status'=>'draft',
  'levels'=>array('season-1'=>array('enabled'=>'1','title'=>'Temporary show trailer save check','trailer_link'=>'https://vimeo.com/1234497843')));
 try { TCNexus_Course_Builder::handle_save(); } catch (ShowTrailerSaveRedirect $e) {}
 if(get_post_meta($id,'_tcnexus_trailer_link',true)!=='https://vimeo.com/1234497843') throw new RuntimeException('Show trailer URL was not persisted');
 echo "Show trailer URL persists through the actual Save Show handler.\n";
} finally {
 remove_filter('wp_redirect',$redirect);
 wp_delete_post($id,true);
}
