# Room constructs WorkManager's database by reflection before the activity starts.
-keep class androidx.work.impl.WorkDatabase_Impl {
    <init>();
}
