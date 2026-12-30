terraform {
  required_version = ">= 1.9"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.16"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
  # Values come from the pipeline: terraform init -backend-config=...
  backend "azurerm" {}
}

provider "azurerm" {
  features {}
  # The service connection may only change one resource group, so it cannot register providers.
  resource_provider_registrations = "none"
}

# The group already exists. Its owner decides who may deploy into it.
data "azurerm_resource_group" "main" {
  name = var.resource_group_name
}

resource "azurerm_storage_account" "data" {
  name                            = "st${var.prefix}${var.environment}${random_string.suffix.result}"
  resource_group_name             = data.azurerm_resource_group.main.name
  location                        = data.azurerm_resource_group.main.location
  account_tier                    = "Standard"
  account_replication_type        = var.environment == "prod" ? "ZRS" : "LRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  tags                            = local.tags
}

resource "random_string" "suffix" {
  length  = 6
  upper   = false
  special = false
}

locals {
  tags = {
    workload    = var.prefix
    environment = var.environment
    managedBy   = "terraform"
  }
}
