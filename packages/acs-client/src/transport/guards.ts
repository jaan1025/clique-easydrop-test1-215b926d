// Validate explicit request scope before sending a request.
import { AcsErrorCode, createAcsError } from './error';

/**
 * Returns `scope.appId` or throws a descriptive `AcsError` (`InvalidAppId`) when
 * missing/empty. App-scoped actions call this instead of silently building
 * `/admin/app_conf/` with an empty segment.
 */
export const requireAppId = (
  scope: { appId: string | undefined },
  actionName?: string,
): string => {
  if (scope.appId) return scope.appId;
  throw createAcsError({
    status: 0,
    statusText: 'Bad Request',
    body: undefined,
    url: '',
    message: `${actionName ?? 'This action'} requires an appId — pass it in the action parameters.`,
    code: AcsErrorCode.InvalidAppId,
  });
};

/**
 * Validate the deployment supplied for this request.
 */
export const requireDeployment = (
  scope: { deploymentId: string | undefined },
  actionName?: string,
): string => {
  const deployment = scope.deploymentId;
  if (deployment) return deployment;
  throw createAcsError({
    status: 0,
    statusText: 'Bad Request',
    body: undefined,
    url: '',
    message: `${actionName ?? 'This action'} requires a deploymentId — pass it in the action parameters.`,
    code: AcsErrorCode.InvalidBatch,
  });
};
