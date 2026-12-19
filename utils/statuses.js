// Single source of truth for destination statuses.
// These must match the CHECK constraint on user_destinations.status.
export const DESTINATION_STATUSES = ["visited", "planning", "bucket_list"];