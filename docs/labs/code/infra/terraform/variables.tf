variable "prefix" {
  type        = string
  description = "Short workload name, lower case letters and numbers"
  validation {
    condition     = can(regex("^[a-z0-9]{3,10}$", var.prefix))
    error_message = "Use 3 to 10 lower case letters or numbers."
  }
}

variable "environment" {
  type    = string
  default = "dev"
  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "Use dev or prod."
  }
}

variable "resource_group_name" {
  type        = string
  default     = "rg-az401"
  description = "Existing resource group"
}
