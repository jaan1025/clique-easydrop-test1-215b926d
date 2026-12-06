/** ACS resource identity supplied by the caller, independent of authentication. */
export interface AppScope {
  appId: string;
}

export interface DeploymentScope extends AppScope {
  deploymentId: string;
}

/** Resource selection may still be pending when a read hook is rendered. */
export interface ReadAppScope {
  appId: string | undefined;
}
