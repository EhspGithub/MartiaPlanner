/**
 * MartiaPlanner — Full Firestore Security Rules Export
 * Mirrors root firestore.rules for one-click copy/download inside CloudInfrastructureDrawer.
 */
export const FIRESTORE_RULES_CONTENT = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Pillar 1: Global Safety Net (Default-Deny Catch-All)
    match /{document=**} {
      allow read, write: if false;
    }

    // =========================================================================
    // HARDENED GLOBAL HELPERS (Supports Anonymous Auth + Optional Google/Email)
    // =========================================================================
    function isAuthenticated() {
      return request.auth != null && request.auth.uid != null;
    }

    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }

    function isValidWorkspaceId(id) {
      return id is string && id.size() >= 6 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function isValidInviteCode(code) {
      return code is string && code.size() >= 8 && code.size() <= 64 && code.matches('^[A-Z0-9_\\\\-]+$');
    }

    function isValidUid(uid) {
      return uid is string && uid.size() >= 1 && uid.size() <= 128 && uid.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function isValidUsername(u) {
      return u is string && u.size() >= 3 && u.size() <= 40 && u.matches('^[a-zA-Z0-9_.\\\\-]+$');
    }

    function isValidRole(role) {
      return role in ['manager', 'student', 'parent', 'counselor'];
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    // Master Membership & Invite Paths
    function memberPath(workspaceId, uid) {
      return /databases/$(database)/documents/workspaces/$(workspaceId)/members/$(uid);
    }

    function workspacePath(workspaceId) {
      return /databases/$(database)/documents/workspaces/$(workspaceId);
    }

    function invitePath(inviteCode) {
      return /databases/$(database)/documents/workspaceInvites/$(inviteCode);
    }

    function isActiveMember(workspaceId) {
      return isAuthenticated()
        && exists(memberPath(workspaceId, request.auth.uid))
        && get(memberPath(workspaceId, request.auth.uid)).data.status == 'active';
    }

    function currentMemberData(workspaceId) {
      return get(memberPath(workspaceId, request.auth.uid)).data;
    }

    function isWorkspaceManager(workspaceId) {
      return isActiveMember(workspaceId)
        && (
          currentMemberData(workspaceId).isOwner == true
          || currentMemberData(workspaceId).role == 'manager'
        );
    }

    function canEditWorkspaceData(workspaceId) {
      return isActiveMember(workspaceId)
        && (
          currentMemberData(workspaceId).isOwner == true
          || currentMemberData(workspaceId).role == 'manager'
          || currentMemberData(workspaceId).role == 'student'
          || (
            currentMemberData(workspaceId).role in ['parent', 'counselor']
            && currentMemberData(workspaceId).canEditPlans == true
          )
        );
    }

    function isBootstrappingWorkspace(workspaceId) {
      return isAuthenticated()
        && !exists(workspacePath(workspaceId))
        && existsAfter(workspacePath(workspaceId))
        && getAfter(workspacePath(workspaceId)).data.ownerId == request.auth.uid;
    }

    function isValidRedeemableInvite(invData, workspaceId) {
      return invData.workspaceId == workspaceId
        && invData.isActive == true
        && invData.revokedAt == null
        && (invData.expiresAt == null || invData.expiresAt > request.time)
        && (invData.maxUses == 0 || invData.usedCount < invData.maxUses);
    }

    // =========================================================================
    // SCHEMA VALIDATORS (Strict hasAll + hasOnly + Types + Sizes)
    // =========================================================================
    function isValidUserAccount(data, userId) {
      return data.keys().hasAll([
          'uid',
          'fullName',
          'username',
          'userType',
          'gradeLevel',
          'activeWorkspaceId',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'uid',
          'fullName',
          'username',
          'userType',
          'gradeLevel',
          'activeWorkspaceId',
          'myWorkspaceIds',
          'createdAt',
          'updatedAt'
        ])
        && data.uid == userId
        && isValidUid(data.uid)
        && data.fullName is string && data.fullName.size() >= 1 && data.fullName.size() <= 100
        && isValidUsername(data.username)
        && isValidRole(data.userType)
        && data.gradeLevel is string && data.gradeLevel.size() <= 60
        && data.activeWorkspaceId is string && data.activeWorkspaceId.size() <= 128
        && (!('myWorkspaceIds' in data) || (data.myWorkspaceIds is list && data.myWorkspaceIds.size() <= 50))
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidDirectoryEntry(data, workspaceCode) {
      return data.keys().hasAll([
          'workspaceId',
          'workspaceName',
          'ownerId',
          'isActive',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'workspaceId',
          'workspaceName',
          'description',
          'ownerId',
          'isActive',
          'createdAt',
          'updatedAt'
        ])
        && data.workspaceId == workspaceCode
        && isValidWorkspaceId(data.workspaceId)
        && data.workspaceName is string && data.workspaceName.size() >= 1 && data.workspaceName.size() <= 100
        && (!('description' in data) || (data.description is string && data.description.size() <= 300))
        && isValidUid(data.ownerId)
        && data.isActive is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidStudentWorkspace(data, workspaceId) {
      return data.keys().hasAll([
          'workspaceId',
          'workspaceName',
          'ownerId',
          'lastUpdatedByUid',
          'lastUpdatedByName',
          'lastOperationId',
          'payloadJson',
          'syncRevision',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'workspaceId',
          'workspaceName',
          'description',
          'ownerId',
          'lastUpdatedByUid',
          'lastUpdatedByName',
          'lastOperationId',
          'payloadJson',
          'syncRevision',
          'isClosed',
          'createdAt',
          'updatedAt'
        ])
        && data.workspaceId == workspaceId
        && isValidWorkspaceId(data.workspaceId)
        && data.workspaceName is string && data.workspaceName.size() >= 1 && data.workspaceName.size() <= 100
        && (!('description' in data) || (data.description is string && data.description.size() <= 300))
        && (!('isClosed' in data) || data.isClosed is bool)
        && isValidUid(data.ownerId)
        && isValidUid(data.lastUpdatedByUid)
        && data.lastUpdatedByName is string && data.lastUpdatedByName.size() >= 1 && data.lastUpdatedByName.size() <= 120
        && data.lastOperationId is string && data.lastOperationId.size() >= 4 && data.lastOperationId.size() <= 128
        && data.payloadJson is string && data.payloadJson.size() >= 2 && data.payloadJson.size() <= 950000
        && data.syncRevision is int && data.syncRevision >= 1
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidWorkspaceMember(data, workspaceId, memberUid) {
      return data.keys().hasAll([
          'uid',
          'workspaceId',
          'fullName',
          'username',
          'displayName',
          'role',
          'educationalRole',
          'status',
          'isOwner',
          'canEditPlans',
          'joinedAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'uid',
          'workspaceId',
          'fullName',
          'username',
          'displayName',
          'role',
          'educationalRole',
          'status',
          'isOwner',
          'canEditPlans',
          'joinedViaInviteCode',
          'joinedAt',
          'updatedAt'
        ])
        && data.uid == memberUid
        && isValidUid(data.uid)
        && data.workspaceId == workspaceId
        && isValidWorkspaceId(data.workspaceId)
        && data.fullName is string && data.fullName.size() >= 1 && data.fullName.size() <= 100
        && isValidUsername(data.username)
        && data.displayName is string && data.displayName.size() >= 1 && data.displayName.size() <= 100
        && isValidRole(data.role)
        && isValidRole(data.educationalRole)
        && data.status in ['active', 'disabled']
        && data.isOwner is bool
        && data.canEditPlans is bool
        && (!('joinedViaInviteCode' in data) || (data.joinedViaInviteCode is string && data.joinedViaInviteCode.size() <= 64))
        && data.joinedAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidJoinRequest(data, workspaceId, requesterUid) {
      return data.keys().hasAll([
          'requesterUid',
          'workspaceId',
          'fullName',
          'username',
          'displayName',
          'requestedRole',
          'inviteCode',
          'status',
          'reviewedByUid',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'requesterUid',
          'workspaceId',
          'fullName',
          'username',
          'displayName',
          'requestedRole',
          'inviteCode',
          'status',
          'reviewedByUid',
          'createdAt',
          'updatedAt'
        ])
        && data.requesterUid == requesterUid
        && isValidUid(data.requesterUid)
        && data.workspaceId == workspaceId
        && isValidWorkspaceId(data.workspaceId)
        && data.fullName is string && data.fullName.size() >= 1 && data.fullName.size() <= 100
        && isValidUsername(data.username)
        && data.displayName is string && data.displayName.size() >= 1 && data.displayName.size() <= 100
        && isValidRole(data.requestedRole)
        && data.inviteCode is string && data.inviteCode.size() <= 64
        && data.status in ['pending', 'approved', 'rejected']
        && data.reviewedByUid is string && data.reviewedByUid.size() <= 128
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidGlobalInvite(data, inviteCode) {
      return data.keys().hasAll([
          'inviteCode',
          'workspaceId',
          'workspaceName',
          'suggestedRole',
          'canEditPlans',
          'createdByUid',
          'isActive',
          'expiresAt',
          'maxUses',
          'usedCount',
          'revokedAt',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'inviteCode',
          'workspaceId',
          'workspaceName',
          'suggestedRole',
          'canEditPlans',
          'createdByUid',
          'isActive',
          'expiresAt',
          'maxUses',
          'usedCount',
          'revokedAt',
          'createdAt',
          'updatedAt'
        ])
        && data.inviteCode == inviteCode
        && isValidInviteCode(data.inviteCode)
        && isValidWorkspaceId(data.workspaceId)
        && data.inviteCode != data.workspaceId
        && data.workspaceName is string && data.workspaceName.size() >= 1 && data.workspaceName.size() <= 100
        && data.suggestedRole in ['parent', 'student', 'counselor', 'manager']
        && data.canEditPlans is bool
        && isValidUid(data.createdByUid)
        && data.isActive is bool
        && (data.expiresAt == null || data.expiresAt is timestamp)
        && data.maxUses is int && data.maxUses >= 0 && data.maxUses <= 1000
        && data.usedCount is int && data.usedCount >= 0
        && (data.revokedAt == null || data.revokedAt is timestamp)
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidInvite(data, workspaceId, inviteCode) {
      return data.keys().hasAll([
          'inviteCode',
          'workspaceId',
          'suggestedRole',
          'createdByUid',
          'isActive',
          'createdAt',
          'updatedAt'
        ])
        && data.keys().hasOnly([
          'inviteCode',
          'workspaceId',
          'suggestedRole',
          'canEditPlans',
          'createdByUid',
          'isActive',
          'expiresAt',
          'maxUses',
          'usedCount',
          'revokedAt',
          'createdAt',
          'updatedAt'
        ])
        && data.inviteCode == inviteCode
        && isValidInviteCode(data.inviteCode)
        && data.workspaceId == workspaceId
        && isValidWorkspaceId(data.workspaceId)
        && data.inviteCode != data.workspaceId
        && isValidRole(data.suggestedRole)
        && (!('canEditPlans' in data) || data.canEditPlans is bool)
        && isValidUid(data.createdByUid)
        && data.isActive is bool
        && (!('expiresAt' in data) || data.expiresAt == null || data.expiresAt is timestamp)
        && (!('maxUses' in data) || (data.maxUses is int && data.maxUses >= 0))
        && (!('usedCount' in data) || (data.usedCount is int && data.usedCount >= 0))
        && (!('revokedAt' in data) || data.revokedAt == null || data.revokedAt is timestamp)
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidAuditLog(data, workspaceId, logId) {
      return data.keys().hasAll([
          'logId',
          'workspaceId',
          'action',
          'actorUid',
          'actorName',
          'summary',
          'operationId',
          'createdAt'
        ])
        && data.keys().hasOnly([
          'logId',
          'workspaceId',
          'action',
          'actorUid',
          'actorName',
          'summary',
          'operationId',
          'createdAt'
        ])
        && data.logId == logId
        && data.logId is string && data.logId.size() >= 4 && data.logId.size() <= 128 && data.logId.matches('^[a-zA-Z0-9_\\\\-]+$')
        && data.workspaceId == workspaceId
        && isValidWorkspaceId(data.workspaceId)
        && data.action is string && data.action.size() >= 2 && data.action.size() <= 64
        && isValidUid(data.actorUid)
        && data.actorName is string && data.actorName.size() >= 1 && data.actorName.size() <= 120
        && data.summary is string && data.summary.size() >= 1 && data.summary.size() <= 400
        && data.operationId is string && data.operationId.size() >= 4 && data.operationId.size() <= 128
        && data.createdAt is timestamp;
    }

    // =========================================================================
    // 1. PRIVATE USER ACCOUNTS (/users/{userId})
    // =========================================================================
    match /users/{userId} {
      allow get: if isOwner(userId);
      allow list: if false;

      allow create: if isOwner(userId)
        && isValidUserAccount(incoming(), userId)
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time;

      allow update: if isOwner(userId)
        && isValidUserAccount(incoming(), userId)
        && incoming().uid == existing().uid
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && incoming().diff(existing()).affectedKeys().hasOnly([
          'fullName',
          'username',
          'userType',
          'gradeLevel',
          'activeWorkspaceId',
          'myWorkspaceIds',
          'updatedAt'
        ]);

      allow delete: if false;
    }

    // =========================================================================
    // 2. WORKSPACE INVITE REGISTRY (/workspaceInvites/{inviteCode})
    //    Non-enumerable exact-code lookup + atomic server-verified redemption
    // =========================================================================
    match /workspaceInvites/{inviteCode} {
      allow get: if isAuthenticated() && isValidInviteCode(inviteCode);
      allow list: if false;

      allow create: if isAuthenticated()
        && isValidInviteCode(inviteCode)
        && isValidGlobalInvite(incoming(), inviteCode)
        && incoming().createdByUid == request.auth.uid
        && incoming().isActive == true
        && incoming().usedCount == 0
        && incoming().revokedAt == null
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time
        && (
          isWorkspaceManager(incoming().workspaceId)
          || isBootstrappingWorkspace(incoming().workspaceId)
        );

      allow update: if isAuthenticated()
        && isValidInviteCode(inviteCode)
        && isValidGlobalInvite(incoming(), inviteCode)
        && incoming().inviteCode == existing().inviteCode
        && incoming().workspaceId == existing().workspaceId
        && incoming().createdByUid == existing().createdByUid
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          // Action A: Owner/Manager revoking or updating invite settings
          (
            isWorkspaceManager(existing().workspaceId)
            && incoming().usedCount == existing().usedCount
            && incoming().diff(existing()).affectedKeys().hasOnly([
              'isActive',
              'suggestedRole',
              'canEditPlans',
              'expiresAt',
              'maxUses',
              'revokedAt',
              'workspaceName',
              'updatedAt'
            ])
          )
          // Action B: Invited user atomically redeeming this invite in same batch as member create
          || (
            isValidRedeemableInvite(existing(), existing().workspaceId)
            && incoming().usedCount == existing().usedCount + 1
            && incoming().isActive == (existing().maxUses > 0 && incoming().usedCount >= existing().maxUses ? false : existing().isActive)
            && incoming().diff(existing()).affectedKeys().hasOnly(['usedCount', 'isActive', 'updatedAt'])
            && existsAfter(memberPath(existing().workspaceId, request.auth.uid))
          )
        );

      allow delete: if isAuthenticated()
        && isValidInviteCode(inviteCode)
        && isWorkspaceManager(existing().workspaceId);
    }

    // =========================================================================
    // 3. WORKSPACE DIRECTORY (/workspaceDirectory/{workspaceCode})
    // =========================================================================
    match /workspaceDirectory/{workspaceCode} {
      allow get: if isAuthenticated() && isValidWorkspaceId(workspaceCode);
      allow list: if false;

      allow create: if isAuthenticated()
        && isValidWorkspaceId(workspaceCode)
        && isValidDirectoryEntry(incoming(), workspaceCode)
        && incoming().ownerId == request.auth.uid
        && incoming().isActive == true
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time
        && existsAfter(workspacePath(workspaceCode));

      allow update: if isValidWorkspaceId(workspaceCode)
        && isWorkspaceManager(workspaceCode)
        && isValidDirectoryEntry(incoming(), workspaceCode)
        && incoming().workspaceId == existing().workspaceId
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          (
            incoming().ownerId == existing().ownerId
            && incoming().diff(existing()).affectedKeys().hasOnly(['workspaceName', 'description', 'isActive', 'updatedAt'])
          )
          || (
            existing().ownerId == request.auth.uid
            && incoming().diff(existing()).affectedKeys().hasOnly(['ownerId', 'updatedAt'])
          )
        );

      allow delete: if false;
    }

    // =========================================================================
    // 4. STUDENT WORKSPACES (/workspaces/{workspaceId})
    // =========================================================================
    match /workspaces/{workspaceId} {
      allow get: if isValidWorkspaceId(workspaceId) && isActiveMember(workspaceId);
      allow list: if false;

      // Atomic creation requires matching owner member doc created in same batch
      allow create: if isAuthenticated()
        && isValidWorkspaceId(workspaceId)
        && isValidStudentWorkspace(incoming(), workspaceId)
        && incoming().ownerId == request.auth.uid
        && incoming().lastUpdatedByUid == request.auth.uid
        && incoming().syncRevision == 1
        && (!('isClosed' in incoming()) || incoming().isClosed == false)
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time
        && existsAfter(memberPath(workspaceId, request.auth.uid))
        && getAfter(memberPath(workspaceId, request.auth.uid)).data.role in ['manager', 'student']
        && getAfter(memberPath(workspaceId, request.auth.uid)).data.isOwner == true
        && getAfter(memberPath(workspaceId, request.auth.uid)).data.status == 'active';

      allow update: if isValidWorkspaceId(workspaceId)
        && isValidStudentWorkspace(incoming(), workspaceId)
        && incoming().workspaceId == existing().workspaceId
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          // Action A: Authorized Study Data Sync (Owner, Manager, Student, or Approved Parent/Counselor)
          (
            canEditWorkspaceData(workspaceId)
            && (!('isClosed' in existing()) || existing().isClosed == false)
            && incoming().ownerId == existing().ownerId
            && incoming().workspaceName == existing().workspaceName
            && incoming().lastUpdatedByUid == request.auth.uid
            && incoming().syncRevision == existing().syncRevision + 1
            && incoming().diff(existing()).affectedKeys().hasOnly([
              'lastUpdatedByUid',
              'lastUpdatedByName',
              'lastOperationId',
              'payloadJson',
              'syncRevision',
              'updatedAt'
            ])
          )
          // Action B: Manager / Owner Updating Metadata or Owner Closing Workspace
          || (
            isWorkspaceManager(workspaceId)
            && incoming().ownerId == existing().ownerId
            && (!('isClosed' in incoming()) || incoming().isClosed == false || existing().ownerId == request.auth.uid)
            && incoming().diff(existing()).affectedKeys().hasOnly(['workspaceName', 'description', 'isClosed', 'updatedAt'])
          )
          // Action C: Current Owner Transferring Ownership Atomically
          || (
            isWorkspaceManager(workspaceId)
            && existing().ownerId == request.auth.uid
            && incoming().ownerId != existing().ownerId
            && existsAfter(memberPath(workspaceId, incoming().ownerId))
            && getAfter(memberPath(workspaceId, incoming().ownerId)).data.role in ['manager', 'student']
            && getAfter(memberPath(workspaceId, incoming().ownerId)).data.isOwner == true
            && getAfter(memberPath(workspaceId, incoming().ownerId)).data.status == 'active'
            && incoming().diff(existing()).affectedKeys().hasOnly(['ownerId', 'updatedAt'])
          )
        );

      allow delete: if false;

      // -----------------------------------------------------------------------
      // 4a. WORKSPACE MEMBERS (/workspaces/{workspaceId}/members/{memberUid})
      // -----------------------------------------------------------------------
      match /members/{memberUid} {
        allow get: if isValidWorkspaceId(workspaceId)
          && isAuthenticated()
          && (request.auth.uid == memberUid || isActiveMember(workspaceId));

        allow list: if isValidWorkspaceId(workspaceId)
          && isActiveMember(workspaceId)
          && request.query.limit <= 100;

        allow create: if isValidWorkspaceId(workspaceId)
          && isValidWorkspaceMember(incoming(), workspaceId, memberUid)
          && incoming().joinedAt == request.time
          && incoming().updatedAt == request.time
          && (
            // Case 1: Bootstrap creator as active owner (student or manager) in atomic batch
            (
              isBootstrappingWorkspace(workspaceId)
              && request.auth.uid == memberUid
              && incoming().role in ['manager', 'student']
              && incoming().isOwner == true
              && incoming().status == 'active'
              && incoming().canEditPlans == true
            )
            // Case 2: Manager/Owner adding an approved member
            || (
              isWorkspaceManager(workspaceId)
              && incoming().isOwner == false
              && incoming().status == 'active'
            )
            // Case 3: Server-verified Atomic Invite Code Redemption (role & edit flag enforced from invite doc;
            // allows parent, counselor, or workspace-scoped manager with isOwner == false, never global super_admin)
            || (
              isAuthenticated()
              && request.auth.uid == memberUid
              && incoming().isOwner == false
              && incoming().status == 'active'
              && 'joinedViaInviteCode' in incoming()
              && isValidInviteCode(incoming().joinedViaInviteCode)
              && exists(invitePath(incoming().joinedViaInviteCode))
              && isValidRedeemableInvite(get(invitePath(incoming().joinedViaInviteCode)).data, workspaceId)
              && incoming().role in ['parent', 'counselor', 'manager']
              && incoming().role == get(invitePath(incoming().joinedViaInviteCode)).data.suggestedRole
              && incoming().educationalRole == incoming().role
              && get(workspacePath(workspaceId)).data.isClosed == false
              && incoming().canEditPlans == (
                get(invitePath(incoming().joinedViaInviteCode)).data.suggestedRole in ['student', 'manager']
                || get(invitePath(incoming().joinedViaInviteCode)).data.canEditPlans == true
              )
              && getAfter(invitePath(incoming().joinedViaInviteCode)).data.usedCount
                == get(invitePath(incoming().joinedViaInviteCode)).data.usedCount + 1
            )
          );

        allow update: if isValidWorkspaceId(workspaceId)
          && isValidWorkspaceMember(incoming(), workspaceId, memberUid)
          && incoming().uid == existing().uid
          && incoming().workspaceId == existing().workspaceId
          && incoming().joinedAt == existing().joinedAt
          && incoming().updatedAt == request.time
          && (
            // Action A: Self-updating ONLY workspace displayName (zero privilege escalation)
            (
              isActiveMember(workspaceId)
              && request.auth.uid == memberUid
              && incoming().diff(existing()).affectedKeys().hasOnly(['displayName', 'updatedAt'])
            )
            // Action B: Owner/Manager updating member role, edit permission, or status (cannot demote/disable owner)
            || (
              isWorkspaceManager(workspaceId)
              && !(existing().isOwner == true && (incoming().role != existing().role || incoming().status != 'active'))
              && incoming().isOwner == existing().isOwner
              && incoming().diff(existing()).affectedKeys().hasOnly([
                'role',
                'status',
                'canEditPlans',
                'displayName',
                'updatedAt'
              ])
            )
            // Action C: Current Owner transferring ownership atomically
            || (
              isWorkspaceManager(workspaceId)
              && get(workspacePath(workspaceId)).data.ownerId == request.auth.uid
              && incoming().diff(existing()).affectedKeys().hasOnly([
                'isOwner',
                'role',
                'canEditPlans',
                'updatedAt'
              ])
            )
          );

        // Manager can remove non-owner members, OR non-owner member can self-leave without touching workspace data
        allow delete: if isValidWorkspaceId(workspaceId)
          && existing().isOwner == false
          && (
            (isWorkspaceManager(workspaceId) && request.auth.uid != memberUid)
            || (isAuthenticated() && request.auth.uid == memberUid)
          );
      }

      // -----------------------------------------------------------------------
      // 4b. JOIN REQUESTS (/workspaces/{workspaceId}/joinRequests/{requesterUid})
      // -----------------------------------------------------------------------
      match /joinRequests/{requesterUid} {
        allow get: if isValidWorkspaceId(workspaceId)
          && isAuthenticated()
          && (request.auth.uid == requesterUid || isWorkspaceManager(workspaceId));

        allow list: if isValidWorkspaceId(workspaceId)
          && isWorkspaceManager(workspaceId)
          && request.query.limit <= 100;

        allow create: if isValidWorkspaceId(workspaceId)
          && isAuthenticated()
          && request.auth.uid == requesterUid
          && isValidJoinRequest(incoming(), workspaceId, requesterUid)
          && exists(/databases/$(database)/documents/workspaceDirectory/$(workspaceId))
          && incoming().status == 'pending'
          && incoming().reviewedByUid == ''
          && incoming().createdAt == request.time
          && incoming().updatedAt == request.time;

        allow update: if isValidWorkspaceId(workspaceId)
          && isValidJoinRequest(incoming(), workspaceId, requesterUid)
          && incoming().requesterUid == existing().requesterUid
          && incoming().workspaceId == existing().workspaceId
          && incoming().createdAt == existing().createdAt
          && incoming().updatedAt == request.time
          && (
            (
              isAuthenticated()
              && request.auth.uid == requesterUid
              && existing().status in ['rejected', 'approved']
              && !exists(memberPath(workspaceId, request.auth.uid))
              && incoming().status == 'pending'
              && incoming().reviewedByUid == ''
              && incoming().diff(existing()).affectedKeys().hasOnly([
                'displayName',
                'requestedRole',
                'inviteCode',
                'status',
                'reviewedByUid',
                'updatedAt'
              ])
            )
            || (
              isWorkspaceManager(workspaceId)
              && existing().status == 'pending'
              && incoming().status in ['approved', 'rejected']
              && incoming().reviewedByUid == request.auth.uid
              && incoming().diff(existing()).affectedKeys().hasOnly([
                'status',
                'reviewedByUid',
                'updatedAt'
              ])
            )
          );

        allow delete: if isValidWorkspaceId(workspaceId)
          && isAuthenticated()
          && (request.auth.uid == requesterUid || isWorkspaceManager(workspaceId));
      }

      // -----------------------------------------------------------------------
      // 4c. WORKSPACE INVITES MIRROR (/workspaces/{workspaceId}/invites/{inviteCode})
      // -----------------------------------------------------------------------
      match /invites/{inviteCode} {
        allow get: if isValidWorkspaceId(workspaceId) && isWorkspaceManager(workspaceId);

        allow list: if isValidWorkspaceId(workspaceId)
          && isWorkspaceManager(workspaceId)
          && request.query.limit <= 50;

        allow create: if isValidWorkspaceId(workspaceId)
          && isValidInvite(incoming(), workspaceId, inviteCode)
          && incoming().createdByUid == request.auth.uid
          && incoming().isActive == true
          && incoming().createdAt == request.time
          && incoming().updatedAt == request.time
          && (isWorkspaceManager(workspaceId) || isBootstrappingWorkspace(workspaceId));

        allow update: if isValidWorkspaceId(workspaceId)
          && isWorkspaceManager(workspaceId)
          && isValidInvite(incoming(), workspaceId, inviteCode)
          && incoming().inviteCode == existing().inviteCode
          && incoming().workspaceId == existing().workspaceId
          && incoming().createdByUid == existing().createdByUid
          && incoming().createdAt == existing().createdAt
          && incoming().updatedAt == request.time
          && incoming().diff(existing()).affectedKeys().hasOnly([
            'isActive',
            'suggestedRole',
            'canEditPlans',
            'expiresAt',
            'maxUses',
            'usedCount',
            'revokedAt',
            'updatedAt'
          ]);

        allow delete: if isValidWorkspaceId(workspaceId) && isWorkspaceManager(workspaceId);
      }

      // -----------------------------------------------------------------------
      // 4d. IMMUTABLE AUDIT LOGS (/workspaces/{workspaceId}/auditLogs/{logId})
      // -----------------------------------------------------------------------
      match /auditLogs/{logId} {
        allow get: if isValidWorkspaceId(workspaceId) && isActiveMember(workspaceId);

        allow list: if isValidWorkspaceId(workspaceId)
          && isActiveMember(workspaceId)
          && request.query.limit <= 100;

        allow create: if isValidWorkspaceId(workspaceId)
          && isValidAuditLog(incoming(), workspaceId, logId)
          && incoming().actorUid == request.auth.uid
          && incoming().createdAt == request.time
          && (
            isActiveMember(workspaceId)
            || isBootstrappingWorkspace(workspaceId)
            || existsAfter(memberPath(workspaceId, request.auth.uid))
          );

        allow update, delete: if false;
      }
    }
  }
}
`;
